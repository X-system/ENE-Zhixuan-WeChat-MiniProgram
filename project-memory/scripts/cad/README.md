# CAD-002 conversion and display preview

This toolchain is scoped to the supplied ENE-EA0180T STEP, not a general Parasolid converter. The original STEP is CAD-002 in ASSETS.json. Retrieve the existing original identity; do not reupload it to Git or a third-party converter. Large outputs use the identities in references/cad/CAD-002-deliverables.json.

Install requirements.txt and package.json in a local tools environment. Run the following with real local input/output paths; source geometry is read only.

```sh
python import_step.py INPUT.STEP OUTPUT_DIR
python mesh_step.py OUTPUT_DIR/ENE-EA0180T.xbf OUTPUT_DIR/ENE-EA0180T-full.glb --deflection 0.15 --angle 0.16
python finalize_cached.py OUTPUT_DIR/ENE-EA0180T-full.glb OUTPUT_DIR/ENE-EA0180T-CAD.glb ../../references/cad/mesh-recovery
node compress_cad.mjs OUTPUT_DIR/ENE-EA0180T-CAD.glb OUTPUT_DIR/ENE-EA0180T-CAD-compact.glb
node validate_cad.cjs OUTPUT_DIR/ENE-EA0180T-CAD.glb
node build_offline_viewer.cjs OUTPUT_DIR/ENE-EA0180T-CAD-compact.glb OUTPUT_DIR/ENE-EA0180T-3D-preview.html
```

assembly_metadata.py accepts CHECKPOINT.xbf and OUTPUT.json, generating source product/instance names. The checked source mapping and numeric display-recovery buffers are retained under references/cad/mesh-recovery. finalize_cached.py validates part bounds, removes the cone recovery's invalid out-of-bounds triangle, normalizes its normals, and appends the display surfaces. These are preview mesh repairs, not changes to the original BRep. The two trimmed-face meshes have about0.85%/0.035% area errors; the tiny cone has about0.418mm2 mesh area versus0.377mm2 CAD area. No manufacturing equivalence is claimed.

The imported XCAF document's length metadata makes RWGltf export metres. Do not apply an additional0.001 scale based on a new test document lacking length metadata. The actual model bounds were checked against STEP. CAD dimensions are not authority for changing catalog specifications or model mapping.

render_cad.cjs accepts MODEL.glb and OUTPUT_DIR. Set CHROME_BIN when using a supplied Chromium executable and LD_LIBRARY_PATH if required by that build. It serves only local CAD/vendor files on127.0.0.1, renders to the canvas, and saves canvas pixels. The scene uses source CAD blue; actual glass names receive transparent display material. PBR roughness/light settings are rendering choices. The original model file retains source materials.

The standalone HTML bundles the compressed GLB, Three.js and decoder without external requests. Drag/orbit, zoom/pan,5s hold→850ms reset→horizontal orbit, manual reset and semitransparent named enclosure panels are implemented. GPU fences bound queued draws while camera/input clocks continue independently. Browser checks verify decoding, bounds and control/camera states; they do not establish desktop/phone frame rate or WeChat acceptance. check_offline.cjs accepts HTML_PATH and REPORT_PATH.

The meshopt file keeps all nodes/mesh definitions/triangle counts and names, uses16bit position/normal quantization and is not lossless. No parts or triangles were deliberately simplified. The complete mesh is too heavy for direct use in the current mini-program package. This task changes no runtime, NAV43, controls, catalog values, snapshots or main.
