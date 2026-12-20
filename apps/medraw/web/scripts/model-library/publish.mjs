// Publishes the built library (models + thumbnails) into storage and the shared `assets` rows.
// Run as the database owner: the app role is not allowed to write shared library rows.
//   node scripts/model-library/publish.mjs local       local Postgres + ./data/blobs
//   node scripts/model-library/publish.mjs supabase    values from ../.env.supabase (bucket over S3)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(web, '..');
const built = resolve(root, 'data/model-library');
const target = process.argv[2];
if (!['local', 'supabase'].includes(target)) {
  console.error('usage: publish.mjs local|supabase');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(resolve(built, 'manifest.json'), 'utf8'));
const { source } = manifest;

function readEnv(file) {
  const out = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^'(.*)'$/, '$1').replace(/^"(.*)"$/, '$1');
  }
  return out;
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const objectPath = (sha) => `${sha.slice(0, 2)}/${sha.slice(2, 4)}/${sha}`;
let store;
let psql;

if (target === 'local') {
  const env = readEnv(resolve(root, '.env'));
  const dir = resolve(root, 'data/blobs');
  store = (sha, bytes) => {
    const file = resolve(dir, objectPath(sha));
    if (existsSync(file)) return 'kept';
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    return 'stored';
  };
  psql = (sql) => execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-qAt', '-d', env.MEDRAW_DB_NAME ?? 'medraw'], { input: sql, encoding: 'utf8' });
} else {
  const env = readEnv(resolve(root, '.env.supabase'));
  const auth = ['--aws-sigv4', `aws:amz:${env.SUPA_S3_REGION}:s3`, '--user', `${env.SUPA_S3_ACCESS_KEY}:${env.SUPA_S3_SECRET_KEY}`];
  store = (sha, bytes, file) => {
    const url = `${env.SUPA_S3_ENDPOINT}/${env.SUPA_S3_BUCKET}/blobs/${objectPath(sha)}`;
    const head = execFileSync('curl', ['-s', '-m', '60', '-o', '/dev/null', '-w', '%{http_code}', '-I', ...auth, url], { encoding: 'utf8' });
    if (head === '200') return 'kept';
    const put = execFileSync('curl', ['-s', '-m', '300', '-o', '/dev/null', '-w', '%{http_code}', ...auth, '-T', file, url], { encoding: 'utf8' });
    if (put !== '200') throw new Error(`upload failed (${put}) for ${file}`);
    return 'stored';
  };
  psql = (sql) => execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-qAt', '-h', env.SUPA_HOST, '-p', env.SUPA_PORT, '-U', env.SUPA_OWNER_USER, '-d', 'postgres'],
    { input: `SET search_path TO medraw, public, extensions;\n${sql}`, encoding: 'utf8', env: { ...process.env, PGPASSWORD: env.SUPA_OWNER_PASSWORD, PGCONNECT_TIMEOUT: '30' } });
}

/** SQL text literal via dollar quoting (values come from our own catalog, never from users). */
const q = (text) => `$mdr$${String(text).replaceAll('$mdr$', '')}$mdr$`;

function upsert({ kind, mime, bytes, sha, title, category, keywords, meta }) {
  const sql = `
    INSERT INTO assets (org_id, kind, mime, byte_size, sha256, storage_key, in_library, title, contains_phi,
                        license, attribution, source_url, category, keywords, meta)
    VALUES (NULL, '${kind}', '${mime}', ${bytes}, decode('${sha}', 'hex'), 'library/${sha}', true, ${q(title)}, false,
            ${q(source.license)}, ${q(source.attribution)}, ${q(source.sourceUrl)}, ${q(category)}, ${q(JSON.stringify(keywords))}::jsonb,
            ${q(JSON.stringify(meta))}::jsonb)
    ON CONFLICT (org_id, sha256) DO UPDATE
      SET title = EXCLUDED.title, category = EXCLUDED.category, keywords = EXCLUDED.keywords, meta = EXCLUDED.meta,
          license = EXCLUDED.license, attribution = EXCLUDED.attribution, source_url = EXCLUDED.source_url, deleted_at = NULL
    RETURNING id;`;
  return psql(sql).trim().split('\n')[0];
}

for (const model of manifest.models) {
  const glbFile = resolve(built, `${model.id}.glb`);
  const webpFile = resolve(built, `${model.id}.webp`);
  const glb = readFileSync(glbFile);
  const glbSha = sha256(glb);
  let thumbnailAssetId = null;
  if (existsSync(webpFile)) {
    const webp = readFileSync(webpFile);
    const webpSha = sha256(webp);
    store(webpSha, webp, webpFile);
    thumbnailAssetId = upsert({ kind: 'image', mime: 'image/webp', bytes: webp.length, sha: webpSha, title: `${model.title} (thumbnail)`,
      category: model.category, keywords: {}, meta: { libraryId: model.id, role: 'thumbnail' } });
  }
  const state = store(glbSha, glb, glbFile);
  const id = upsert({ kind: 'model3d', mime: 'model/gltf-binary', bytes: glb.length, sha: glbSha, title: model.title, category: model.category,
    keywords: model.keywords, meta: { libraryId: model.id, parts: model.parts, triangles: model.triangles, thumbnailAssetId } });
  // An earlier build of the same model stays downloadable for boards that already use it, but leaves the picker.
  psql(`UPDATE assets SET meta = meta || '{"superseded": true}'::jsonb
        WHERE org_id IS NULL AND kind = 'model3d' AND meta->>'libraryId' = ${q(model.id)} AND id <> '${id}';`);
  console.log(`${model.id.padEnd(14)} ${state.padEnd(6)} ${(glb.length / 1e6).toFixed(2)} MB  asset ${id}`);
}
console.log(`published ${manifest.models.length} models to ${target}`);
