-- Library items (shared 3D models) need their licence and credit kept with them, plus display metadata.
ALTER TABLE assets
  ADD COLUMN license      text,                          -- e.g. 'CC BY 4.0'
  ADD COLUMN attribution  text,                          -- credit line exactly as the licensor requires
  ADD COLUMN source_url   text,
  ADD COLUMN category     text,                          -- picker grouping, e.g. 'Cardiovascular'
  ADD COLUMN meta         jsonb NOT NULL DEFAULT '{}';   -- {"parts": 83, "triangles": 103000, "thumbnailAssetId": "..."}

-- A library item without a licence must never be published.
ALTER TABLE assets ADD CONSTRAINT assets_library_needs_license
  CHECK (NOT in_library OR org_id IS NOT NULL OR (license IS NOT NULL AND attribution IS NOT NULL));
