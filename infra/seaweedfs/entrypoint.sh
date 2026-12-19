#!/bin/sh
# Renders the S3 identity config from env (S3_ACCESS_KEY / S3_SECRET_KEY from ../.env)
# and starts a single-node SeaweedFS (master + volume + filer + S3 gateway).
set -eu

DATA_DIR="${WEED_DATA_DIR:-/data}"
CONF=/tmp/s3.json
mkdir -p "$DATA_DIR"

if [ -n "${S3_ACCESS_KEY:-}" ] && [ -n "${S3_SECRET_KEY:-}" ]; then
  cat > "$CONF" <<EOF
{
  "identities": [
    {
      "name": "less",
      "credentials": [
        { "accessKey": "${S3_ACCESS_KEY}", "secretKey": "${S3_SECRET_KEY}" }
      ],
      "actions": ["Admin", "Read", "List", "Tagging", "Write"]
    }
  ]
}
EOF
  S3_CONFIG_FLAG="-s3.config=$CONF"
else
  echo "WARN: S3_ACCESS_KEY/S3_SECRET_KEY not set; S3 gateway runs WITHOUT auth (dev only)" >&2
  S3_CONFIG_FLAG=""
fi

# shellcheck disable=SC2086
exec weed server \
  -dir="$DATA_DIR" \
  -ip="${WEED_ADVERTISE_IP:-seaweedfs}" -ip.bind=0.0.0.0 \
  -master.port=9333 \
  -master.volumeSizeLimitMB=1024 \
  -volume.port=8080 \
  -volume.max=0 \
  -filer -filer.port=8888 \
  -s3 -s3.port=8333 $S3_CONFIG_FLAG
