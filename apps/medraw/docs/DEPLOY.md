# Deploying medraw (VPS + Supabase)

Same shape as the HMS deployment: GitHub Actions connect to the VPS over SSH, the checkout under
`/opt/zenohosp` is reset to `origin/main`, the backend and sync server run in Docker, and nginx serves
the built web app. Postgres and file storage are a Supabase project.

```
browser ── https ──▶ nginx on the VPS
                      ├─ /            static files in /var/www/medraw
                      ├─ /api/*   ──▶ medraw-backend  (Docker, 127.0.0.1:8111) ──▶ Supabase Postgres + Storage
                      └─ /sync    ──▶ medraw-sync     (Docker, 127.0.0.1:8112) ──▶ medraw-backend
```

Files: `backend/Dockerfile`, `sync/Dockerfile`, `deploy/docker-compose.yml`, `deploy/medraw.env.example`,
`deploy/supabase-setup.sql`, `deploy/nginx-medraw.conf.example`, `.github/workflows/deploy-*.yml`.

## 1. Supabase project (once)

1. Create the project in **Mumbai (ap-south-1)**. Untick "Enable Data API" and "Grant API access to new
   tables automatically": medraw uses neither.
2. SQL editor: run `deploy/supabase-setup.sql` after putting a long random password in it. It creates the
   `medraw` schema and the `medraw_app` role (the app is deliberately not the table owner, so row-level
   security applies to it).
3. Storage: create a **private** bucket named `medraw`. Under Storage settings enable the S3 connection and
   create an access key.
4. Note the project ref, region, database password and the S3 key pair. They go into the env file on the
   VPS only.

Connection: use the **session pooler on port 5432**. The transaction pooler (6543) does not support the
prepared statements the JDBC driver uses.

## 2. VPS (once)

```
cd /opt/zenohosp && git clone <repo url> medical-discussion
cp medical-discussion/deploy/medraw.env.example /opt/zenohosp/env/medraw.env && chmod 600 /opt/zenohosp/env/medraw.env
# edit /opt/zenohosp/env/medraw.env: Supabase values, and two secrets from `openssl rand -hex 32`
sudo cp medical-discussion/deploy/nginx-medraw.conf.example /etc/nginx/sites-available/medraw
# edit server_name, then:
sudo ln -s /etc/nginx/sites-available/medraw /etc/nginx/sites-enabled/medraw
sudo nginx -t && sudo systemctl reload nginx && sudo certbot --nginx -d medraw.zenohosp.com
sudo mkdir -p /var/www/medraw && sudo chown "$USER" /var/www /var/www/medraw
```

Check that host ports 8111 and 8112 are free (`ss -ltnp`); change them in the env file and the nginx file
if not. Memory: the backend container uses about 350 MB, the sync server about 25 MB plus open boards.

## 3. GitHub (once)

Repository secrets, same names as HMS: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`.

## 4. Deploy

Actions tab → run **Deploy medraw backend and sync to VPS** first (it runs the database migrations and
waits for the backend to report healthy), then **Deploy medraw web to VPS**. Both are manual for now; the
`push:` trigger is written as a comment in each file for when the first deploy has been checked.

The web bundle is built on the GitHub runner and copied over, unlike HMS which builds on the VPS: this
build needs about 700 MB of memory.

## Things to know before real use

- **Open access.** There is no real login yet: anyone who can reach the URL gets a guest identity and can
  create boards and upload images. To restrict it, set `MEDRAW_ACCESS_CODE` in the env file to a long random
  phrase and restart the backend: every browser must then enter the code once (ten wrong tries lock an
  address out for ten minutes). An nginx IP allow-list also works; nginx basic auth does not (it collides
  with the API's own `Authorization` header). All data is the fake sample hospital.
- **One sync container.** Board documents live in that process's memory. Never scale it to two.
- **Storage is bounded per board, not overall.** Each board keeps its newest 30 automatic snapshots and
  every named version; older ones are removed. Deleted boards are only soft-deleted, so watch the database
  size on the free plan (500 MB quota); a retention job is not built.
- **Free plan.** Projects pause after a week without activity, and the session pooler allows 15
  connections per user (medraw is set to 8).
- **Policy.** PRODUCT.md says patient data stays on servers ZenoHosp controls in India. Hosted Supabase is
  for demo data only unless that rule changes.

## Verified locally before writing this

Both images build and run under `deploy/docker-compose.yml`; the nginx example was run in front of them
with the production web bundle; the whole app was exercised in a separate `medraw` schema (tables, types,
row-level security, image upload). The S3 storage class is tested against an in-process S3 look-alike, but
it has **not** yet been run against a real Supabase bucket.
