-- App role privileges: no DELETE except membership rows; audit_log is insert-only.
GRANT USAGE ON SCHEMA public TO ${appRole};
GRANT SELECT, INSERT, UPDATE ON orgs, users, cases, boards, board_updates, board_versions,
  comments, assets, share_links TO ${appRole};
GRANT SELECT, INSERT, UPDATE, DELETE ON board_members TO ${appRole};
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM ${appRole};
GRANT SELECT, INSERT ON audit_log TO ${appRole};
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${appRole};
