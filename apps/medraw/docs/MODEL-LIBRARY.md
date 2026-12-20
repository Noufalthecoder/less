# Medical 3D model library

The picker's library is built from **BodyParts3D** (The Database Center for Life Science, Japan): a
reference human anatomy reconstructed from MRI, published as separately named parts.

- Licence: **CC BY 4.0** (checked on the official licence page, last updated 2025-02-27):
  https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Required credit, shown in the picker, in each model's "About" panel and embedded in every .glb:
  "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
- Our changes (CC BY asks that changes are indicated): converted to glTF, grouped into organs, coloured by
  tissue type, compressed.

The models are real anatomical shapes with physically based materials. They are not photo-textured: for that
a 3D artist paints textures, and such .glb files can be imported through "Import .glb" (Draco, Meshopt and
KTX2 compressed files are supported).

## What is in it

16 models: heart (83 structures), brain, airways and lung vessels, liver, stomach and intestines, kidneys and
bladder, skull, spine, lumbar spine, rib cage, pelvis, knee joint, hand, foot, eye, axial skeleton.
Known limits of the source data: no lung tissue surfaces (only bronchial tree and vessels), no limb bones in
the skeleton set, ventricles are represented by their chamber volumes.

## Rebuilding and publishing

Everything runs from `web/`. Downloads and outputs live under `data/` (git-ignored).

```
# 1. Download the source once (65 MB)
mkdir -p ../data/bp3d && cd ../data/bp3d
B=https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST
curl -LO $B/partof_element_parts.txt && curl -L -o partof.zip $B/partof_BP3D_4.0_obj_99.zip && unzip -q partof.zip
cd ../../web

# 2. Build the .glb files (about 10 seconds) -> data/model-library/
node scripts/model-library/build.mjs

# 3. Render thumbnails with the real viewer (needs the dev server on :5173)
node scripts/model-library/thumbnails.mjs

# 4. Publish models + thumbnails to storage and the shared `assets` rows
node scripts/model-library/publish.mjs local        # local Postgres + data/blobs
node scripts/model-library/publish.mjs supabase     # bucket + database from ../.env.supabase
```

`scripts/model-library/catalog.mjs` is the curated list: which anatomy concepts form each model, search
keywords in English, Hindi and Tamil, and the tissue colours. Builds are deterministic, so republishing an
unchanged model is a no-op. A changed model is published as a new asset; the old one stays downloadable for
boards that already use it but leaves the picker.

Library rows have `org_id IS NULL` and are readable by every hospital. Only the database owner can write
them (row-level security refuses the app role), and the database rejects a library item without a licence
and credit.

## Adding another source

Add its licence and credit to the catalog, confirm the licence allows redistribution and commercial use, and
keep the credit text exactly as the licensor specifies. Do not add models whose licence is non-commercial
(CC BY-NC) or unclear.
