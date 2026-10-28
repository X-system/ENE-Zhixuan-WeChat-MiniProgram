# R75 authentic CAD mobile build

Source: CAD-002 complete assembly converted in R74. This build uses the verified 42,011,280-byte meshopt GLB (SHA256 d021be3cba455446130b8a59be7b1149b148c8019e01424464d374be2933252c). Original STEP, master GLB and compact GLB identities remain in ../CAD-002-deliverables.json under references/cad; do not send originals to converters or commit them to Git.

The CAD has one blue engineering material. Product paint, glass, display and labels derive from SRC-001, original EA homepage photograph and existing R71 logo/HMI atlas. Source model includes different internal naming; used as an EA series representative only. Catalog specifications remain unchanged; MA uses its previous model. A signal tower, isolator face and two safety decals are supplementary photo-based details.

Build from a disposable parent directory with the existing project checked out as r71-project. Copy these scripts to r75-cad. Materialize the existing compact GLB to restored-cad/ENE软件项目/ENE-EA0180T-CAD-compact.glb using the current Library transfer workflow; do not recreate its Library identity.

Dependencies: Node22; @gltf-transform/core,functions,extensions 4.1.1; meshoptimizer0.22.0; three0.170.0; fflate0.8.2; esbuild0.25.0. Python: numpy2.3.5, scipy1.17.0, trimesh5.2.0, embreex4.4.0.post1. Browser QA uses primary-runtime Playwright and a locally extracted Chromium153, not an external rendering service.

```
node r75-cad/prepare.mjs restored-cad/ENE软件项目/ENE-EA0180T-CAD-compact.glb
python3 r75-cad/pack.py
node r75-cad/build.cjs
```

prepare: import meshopt, apply exact node matrices, weld equal positions, simplify each primitive independently (requested absolute error .12mm exterior / .6mm internal; not a certified maximum Hausdorff deviation). Retains 1126 source mesh nodes / 1130 primitives and all semantic names in material-parts.json. Compact source has quantization already; do not describe this LOD as manufacturing-equivalent or infer missing source colors.

pack: transfer nearest source corner normals while choosing the crease side closest to the simplified face normal; zero-area triangles are removed; record fallback count. Split actual cover triangles into teal/metallic trim/white bands. Bake 16 hemisphere contact samples with80mm radius and1.5mm origin offset in source units, transparent glass excluded. Pack position u16, octahedral normal i16 and AO u8; ZigZag index differences then zlib. Runtime carries AO in normal magnitude and normalizes direction before lighting. Quantized batches retain geometry and crease normals, while CPU expansion is released after GPU upload.

build: seven local JS subpackages, no CDN or runtime CAD export. Native relative require.async paths load geometry, failure retains original photo and exposes retry. Keep minified=false/postcss=true and the96KiB reserve below2MiB for main and each subpackage. Standard ci.preview uses useCOS:true for the whole package; no diagnostic/private source-export API was introduced.

Browser checks cover geometry decode, prewarm/photo handoff, first-frame auto orbit, fixed room, five-second release/reset, lifecycle cleanup and four actual WebGL views. Browser timing is not native phone performance, and render similarity is not user acceptance. Main/technical defaults are unchanged. NAV43's20 frozen files, V0.0.6 and main must remain unchanged.

Official references checked2026-10-29:
- https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/index.d.ts (relative require.async)
- https://github.com/wechat-miniprogram/miniprogram-ci-dist/blob/master/README.md (useCOS)
- https://github.com/zeux/meshoptimizer/blob/master/js/README.md (simplification error metrics)
