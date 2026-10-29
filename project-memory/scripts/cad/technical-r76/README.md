# R76 authentic CAD scene reproduction

This is an implementation checkpoint, not completed QA or a compiled preview.

Work from a parent workspace with r71-project as the mini-program checkout and copy this folder’s contents into r76-cad. Preserve source CAD and original R75 data. Reconstruct r75-cad/mobile-packet.z by concatenating the base64 exports of cad-ea-0…6/data.js at R75 runtime commit 17ba03307330a79050dfd245449c09e0e03d298b (not the new v2 exports). The retained header.json supplies independently checked primitive chunk ranges when the expensive R75 parts.bin cache is absent.

Run python3 r76-cad/repack.py. It verifies a bitwise roundtrip against R75 and records per-material canonical indexed vertex/normal/AO SHA256. It changes compression and source selection metadata, not quantization, normal precision or triangles. Run NODE_PATH pointing to dependencies node r76-cad/build.cjs. Dependencies pinned for this workflow: esbuild0.25.0 / fflate0.8.2; directory resolution currently expects r75-cad/node_modules. This populates the same seven local subpackages; it never sends raw CAD to converters or a CDN.

rig-map.json and technical.js are the reviewed part membership and actual rigid motion implementation. mapping.py optionally regenerates membership/provenance from R75 prepare.mjs parts.json, requiring the source CAD cache. header.json must retain primitive order/ranges. The original mechanical dimensions, photo calibration and geometric limitations remain those recorded for CAD-002/R75.

Run project-memory/scripts/ui/cad-product.test.cjs, cad-technical.test.cjs and machine-3d.test.cjs plus the other UI tests. Production browser rendering: render-machine-3d.cjs; modal checks: render-layout-review.cjs and inspect-technical-demos.cjs. Current browser environment lacks CJK glyph coverage; it cannot certify native phone appearance, timing or FPS.

No customer mold/product CAD or MA-specific CAD was supplied. Visible reference contact planes and the drop demonstration plate are teaching overlays; MA numeric parameters remain the actual selected catalog values with EA reference-geometry disclosure.
