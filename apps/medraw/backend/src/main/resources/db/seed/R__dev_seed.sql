-- Fake local seed data only (local profile). Two hospitals, five roles each. Idempotent.
INSERT INTO orgs (id, name, hms_tenant_ref) VALUES
  ('0a000000-0000-4000-8000-000000000001', 'Zeno General Hospital, Chennai', 'zgh-chennai'),
  ('0b000000-0000-4000-8000-000000000002', 'Zeno Care Hospital, Madurai', 'zch-madurai')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, org_id, hms_user_ref, display_name, role) VALUES
  ('a1000000-0000-4000-8000-000000000001', '0a000000-0000-4000-8000-000000000001', 'zgh-u-admin',      'Ravi Shankar',      'admin'),
  ('a1000000-0000-4000-8000-000000000002', '0a000000-0000-4000-8000-000000000001', 'zgh-u-consultant', 'Dr. Ananya Rao',    'consultant'),
  ('a1000000-0000-4000-8000-000000000003', '0a000000-0000-4000-8000-000000000001', 'zgh-u-resident',   'Dr. Vikram Iyer',   'resident'),
  ('a1000000-0000-4000-8000-000000000004', '0a000000-0000-4000-8000-000000000001', 'zgh-u-intern',     'Dr. Priya Nair',    'intern'),
  ('a1000000-0000-4000-8000-000000000005', '0a000000-0000-4000-8000-000000000001', 'zgh-u-staff',      'Meena Krishnan',    'staff'),
  ('a1000000-0000-4000-8000-000000000006', '0a000000-0000-4000-8000-000000000001', 'zgh-u-resident-2', 'Dr. Arjun Menon',   'resident'),
  ('b2000000-0000-4000-8000-000000000001', '0b000000-0000-4000-8000-000000000002', 'zch-u-admin',      'Lakshmi Sundaram',  'admin'),
  ('b2000000-0000-4000-8000-000000000002', '0b000000-0000-4000-8000-000000000002', 'zch-u-consultant', 'Dr. Suresh Kumar',  'consultant'),
  ('b2000000-0000-4000-8000-000000000003', '0b000000-0000-4000-8000-000000000002', 'zch-u-resident',   'Dr. Kavya Raman',   'resident'),
  ('b2000000-0000-4000-8000-000000000004', '0b000000-0000-4000-8000-000000000002', 'zch-u-intern',     'Dr. Rahul Pillai',  'intern'),
  ('b2000000-0000-4000-8000-000000000005', '0b000000-0000-4000-8000-000000000002', 'zch-u-staff',      'Selvi Murugan',     'staff')
ON CONFLICT (id) DO NOTHING;
