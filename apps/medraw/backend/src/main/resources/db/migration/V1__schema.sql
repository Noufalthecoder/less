-- medraw: minimal Postgres schema (v1, 2026-12-06)
-- 11 tables. Target: PostgreSQL 16+ self-hosted in India.
--
-- Foundation rules baked in:
--   * UUID primary keys (app may send UUIDv7 for time-ordered ids; DB default is v4).
--   * Every tenant row carries org_id. Child tables use composite FKs (org_id, x_id)
--     so a row can never point at another hospital's data, even through a bug.
--   * Row-level security on org_id (see bottom) as a second wall.
--   * Board content = Yjs. board_updates is the append-only sync log,
--     board_versions holds compacted snapshots (version history + fast load).
--   * audit_log is append-only (UPDATE/DELETE blocked by trigger) and has no FKs
--     to content, so it survives deletes.
--   * Soft delete (deleted_at) on user content; nothing clinical is hard-deleted by the app.
--   * Patient identity stays in ZenoHosp HMS. medraw stores only references (hms_*_ref).

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()

-- ---------- enums ----------
CREATE TYPE user_role    AS ENUM ('admin', 'consultant', 'resident', 'intern', 'staff');
CREATE TYPE board_access AS ENUM ('owner', 'editor', 'commenter', 'viewer');
CREATE TYPE share_audience AS ENUM ('staff', 'patient');
CREATE TYPE asset_kind   AS ENUM ('image', 'model3d', 'pdf');
CREATE TYPE version_kind AS ENUM ('auto', 'manual');

-- ---------- tenancy & identity ----------
CREATE TABLE orgs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  hms_tenant_ref  text NOT NULL UNIQUE,          -- id of the hospital in ZenoHosp
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (                              -- mirror of ZenoHosp login; no passwords here
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES orgs(id),
  hms_user_ref    text NOT NULL,                  -- ZenoHosp user id (SSO subject)
  display_name    text NOT NULL,
  role            user_role NOT NULL,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, hms_user_ref),
  UNIQUE (org_id, id)
);

-- ---------- clinical link ----------
CREATE TABLE cases (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES orgs(id),
  hms_case_ref    text NOT NULL,                  -- admission / encounter id in HMS
  hms_patient_ref text NOT NULL,                  -- patient id in HMS (no name/PHI copied)
  title           text NOT NULL,                  -- e.g. "Bed 12 - post-op review"
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  archived_at     timestamptz,
  UNIQUE (org_id, hms_case_ref),
  UNIQUE (org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES users(org_id, id)
);

-- ---------- boards ----------
CREATE TABLE boards (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES orgs(id),
  case_id         uuid,                           -- NULL = teaching / general board
  title           text NOT NULL,
  last_seq        bigint NOT NULL DEFAULT 0,      -- highest board_updates.seq
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE (org_id, id),
  FOREIGN KEY (org_id, case_id)    REFERENCES cases(org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES users(org_id, id)
);
CREATE INDEX boards_case_idx ON boards (org_id, case_id) WHERE deleted_at IS NULL;

CREATE TABLE board_members (
  org_id          uuid NOT NULL,
  board_id        uuid NOT NULL,
  user_id         uuid NOT NULL,
  access          board_access NOT NULL,
  added_by        uuid NOT NULL,
  added_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board_id, user_id),
  FOREIGN KEY (org_id, board_id) REFERENCES boards(org_id, id),
  FOREIGN KEY (org_id, user_id)  REFERENCES users(org_id, id),
  FOREIGN KEY (org_id, added_by) REFERENCES users(org_id, id)
);
CREATE INDEX board_members_user_idx ON board_members (org_id, user_id);

-- Yjs sync log: one row per merged update from the sync server. Append-only.
CREATE TABLE board_updates (
  org_id          uuid NOT NULL,
  board_id        uuid NOT NULL,
  seq             bigint NOT NULL,                -- per-board 1,2,3... (from boards.last_seq)
  user_id         uuid,                           -- who caused it (NULL = system/merge)
  update          bytea NOT NULL,                 -- Yjs binary update
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board_id, seq),
  FOREIGN KEY (org_id, board_id) REFERENCES boards(org_id, id),
  FOREIGN KEY (org_id, user_id)  REFERENCES users(org_id, id)
);

-- Snapshots: version history + fast load (load snapshot, then replay updates > upto_seq).
CREATE TABLE board_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL,
  board_id        uuid NOT NULL,
  version_no      integer NOT NULL,
  upto_seq        bigint NOT NULL,                -- snapshot includes updates 1..upto_seq
  kind            version_kind NOT NULL,
  label           text,                           -- e.g. "Before consultant review"
  snapshot        bytea NOT NULL,                 -- Yjs state (encodeStateAsUpdate)
  created_by      uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (board_id, version_no),
  FOREIGN KEY (org_id, board_id)   REFERENCES boards(org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES users(org_id, id)
);

CREATE TABLE comments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL,
  board_id        uuid NOT NULL,
  element_id      text,                           -- Excalidraw element id (NULL = board-level)
  parent_id       uuid REFERENCES comments(id),   -- reply thread
  author_id       uuid NOT NULL,
  body            text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  edited_at       timestamptz,
  resolved_at     timestamptz,
  deleted_at      timestamptz,
  FOREIGN KEY (org_id, board_id)  REFERENCES boards(org_id, id),
  FOREIGN KEY (org_id, author_id) REFERENCES users(org_id, id)
);
CREATE INDEX comments_board_idx ON comments (board_id, created_at);

-- ---------- files & library ----------
-- One table for every uploaded file (board images, 3D .glb, PDFs) and the searchable library.
-- Bytes live in self-hosted object storage (e.g. MinIO); only the key is stored here.
CREATE TABLE assets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid REFERENCES orgs(id),       -- NULL = shared medraw library (all hospitals)
  kind            asset_kind NOT NULL,
  mime            text NOT NULL,
  byte_size       bigint NOT NULL CHECK (byte_size > 0),
  sha256          bytea NOT NULL,                 -- dedupe + integrity
  storage_key     text NOT NULL UNIQUE,
  in_library      boolean NOT NULL DEFAULT false, -- true = shows in the element/image library
  title           text,
  tags            text[] NOT NULL DEFAULT '{}',   -- e.g. {cardiology, ecg}
  keywords        jsonb NOT NULL DEFAULT '{}',    -- {"en":["heart"],"hi":["दिल"],"ta":["இதயம்"]}
  contains_phi    boolean NOT NULL DEFAULT true,  -- patient photos/scans; library items set false
  created_by      uuid REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE NULLS NOT DISTINCT (org_id, sha256),
  CHECK (NOT (in_library AND contains_phi))       -- PHI can never enter the library
);
CREATE INDEX assets_tags_idx     ON assets USING gin (tags)     WHERE in_library;
CREATE INDEX assets_keywords_idx ON assets USING gin (keywords jsonb_path_ops) WHERE in_library;

-- ---------- sharing ----------
CREATE TABLE share_links (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL,
  board_id        uuid NOT NULL,
  token_hash      bytea NOT NULL UNIQUE,          -- sha256 of the token; raw token never stored
  access          board_access NOT NULL DEFAULT 'viewer'
                  CHECK (access IN ('viewer', 'commenter')),
  audience        share_audience NOT NULL,        -- 'patient' = simplified patient view
  lang            text NOT NULL DEFAULT 'en',     -- patient view language: en / hi / ta ...
  expires_at      timestamptz NOT NULL,           -- links always expire
  revoked_at      timestamptz,
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (org_id, board_id)   REFERENCES boards(org_id, id),
  FOREIGN KEY (org_id, created_by) REFERENCES users(org_id, id)
);

-- ---------- audit ----------
-- Who viewed / changed / shared / exported what. No FKs to content on purpose.
CREATE TABLE audit_log (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id          uuid NOT NULL REFERENCES orgs(id),
  at              timestamptz NOT NULL DEFAULT now(),
  actor_user_id   uuid,                           -- staff member, or
  actor_share_id  uuid,                           -- share link (patient / guest viewer)
  action          text NOT NULL,                  -- board.view, board.edit, version.restore,
                                                  -- share.create, share.open, export.png, member.add ...
  board_id        uuid,
  target_type     text,                           -- 'board' | 'comment' | 'asset' | 'share_link' ...
  target_id       text,
  ip              inet,
  user_agent      text,
  details         jsonb NOT NULL DEFAULT '{}',
  CHECK (actor_user_id IS NOT NULL OR actor_share_id IS NOT NULL OR action LIKE 'system.%')
);
CREATE INDEX audit_board_idx ON audit_log (org_id, board_id, at);
CREATE INDEX audit_actor_idx ON audit_log (org_id, actor_user_id, at);

CREATE FUNCTION audit_log_block_changes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END $$;
CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_block_changes();

-- ---------- row-level security (tenant wall) ----------
-- The app runs as a non-owner role and does: SET app.org_id = '<org uuid>' per request/connection.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','cases','boards','board_members','board_updates',
                           'board_versions','comments','share_links','audit_log']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY tenant_isolation ON %I
                     USING (org_id = current_setting('app.org_id')::uuid)
                     WITH CHECK (org_id = current_setting('app.org_id')::uuid)$p$, t);
  END LOOP;
END $$;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_or_shared ON assets
  USING (org_id IS NULL OR org_id = current_setting('app.org_id')::uuid)
  WITH CHECK (org_id = current_setting('app.org_id')::uuid);  -- shared library written by platform admin only
