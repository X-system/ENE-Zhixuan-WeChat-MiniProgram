# R93 fixed dimensions QA

The production dimension scene is fixed. Height uses the visible rear clamping-end corner; width stays at the injection end. The source CAD buffers and display scale are retained.

From the repository root, run `node project-memory/scripts/dimension-r93/capture.cjs . OUTDIR`, render `OUTDIR/cad-*-default.json` with `python3 project-memory/scripts/dimension-options-r90/work/render-frames.py OUTDIR/cad-288-default.json OUTDIR/cad-361-default.json OUTDIR/cad-398-default.json`, then run `python3 project-memory/scripts/dimension-r93/overlay.py OUTDIR`.

This uses the actual production scene, GPU commands and projected measurements at logical widths 288/361/398. It requires Pillow, Mesa EGL/GLES2 and Noto Sans CJK. Results are internal GPU layout QA, not WeChat screenshots or native modal validation.

`machine-3d.test.cjs` exercises the production component's blocked orbit, pinch and pan events, exact modal content, once-per-gesture behavior, non-stacking, tap/jitter filtering and lifecycle cleanup. The footprint suite checks 16 catalog models at all three widths, true ruler spans, rear H and front W. Other parameter interactions remain covered by the shared component tests.
