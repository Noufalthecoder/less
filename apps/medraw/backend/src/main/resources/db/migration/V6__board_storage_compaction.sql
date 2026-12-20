-- Storage compaction for one board. Without it the sync log and automatic snapshots grow without bound.
--
-- What it removes:
--   * automatic snapshots beyond the newest p_keep_auto (named versions made by people are never touched);
--   * sync-log rows already contained in the two newest snapshots. Loading a board needs only the newest
--     snapshot plus the log after it; keeping the log back to the second newest leaves a safety margin.
--
-- The app role has no DELETE right on these tables. This function runs with the owner's rights instead,
-- and only for a board that belongs to the caller's hospital, so the app can compact but never delete freely.
CREATE FUNCTION medraw_compact_board(p_board uuid, p_keep_auto integer)
RETURNS TABLE (versions_removed integer, updates_removed integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = "${flyway:defaultSchema}", pg_temp
AS $$
DECLARE
  v_org   uuid;
  v_floor bigint;
BEGIN
  IF p_keep_auto IS NULL OR p_keep_auto < 2 THEN
    RAISE EXCEPTION 'medraw_compact_board: keep at least 2 automatic versions';
  END IF;
  SELECT org_id INTO v_org FROM boards WHERE id = p_board FOR UPDATE;
  IF v_org IS NULL OR v_org::text IS DISTINCT FROM current_setting('app.org_id', true) THEN
    RAISE EXCEPTION 'medraw_compact_board: board is not in the current hospital';
  END IF;

  DELETE FROM board_versions v
   WHERE v.board_id = p_board
     AND v.kind = 'auto'
     AND v.id NOT IN (SELECT k.id FROM board_versions k
                       WHERE k.board_id = p_board AND k.kind = 'auto'
                       ORDER BY k.upto_seq DESC, k.version_no DESC
                       LIMIT p_keep_auto);
  GET DIAGNOSTICS versions_removed = ROW_COUNT;

  SELECT s.upto_seq INTO v_floor FROM board_versions s
   WHERE s.board_id = p_board
   ORDER BY s.upto_seq DESC, s.version_no DESC
   OFFSET 1 LIMIT 1;
  updates_removed := 0;
  IF v_floor IS NOT NULL THEN
    DELETE FROM board_updates u WHERE u.board_id = p_board AND u.seq <= v_floor;
    GET DIAGNOSTICS updates_removed = ROW_COUNT;
  END IF;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION medraw_compact_board(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION medraw_compact_board(uuid, integer) TO ${appRole};
