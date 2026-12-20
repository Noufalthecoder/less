-- Local Notifier writes here; the live notifier will drain it to SMTP/SMS gateways.
CREATE TYPE notify_channel AS ENUM ('in_app', 'email', 'sms', 'whatsapp');

CREATE TABLE notification_outbox (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES orgs(id),
  channel         notify_channel NOT NULL,
  recipient       text NOT NULL,
  subject         text NOT NULL,
  body            text NOT NULL,
  board_id        uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz
);
CREATE INDEX notification_outbox_org_idx ON notification_outbox (org_id, created_at DESC);

ALTER TABLE notification_outbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON notification_outbox
  USING (org_id = current_setting('app.org_id')::uuid)
  WITH CHECK (org_id = current_setting('app.org_id')::uuid);

GRANT SELECT, INSERT, UPDATE ON notification_outbox TO ${appRole};
