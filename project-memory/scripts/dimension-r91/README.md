# R91 footprint QA reproduction

Internal GPU rendering and production measurement projection checks, not WeChat device screenshots.

From repository root, run `node project-memory/scripts/dimension-r91/capture.cjs`, render its `frames/cad-*.json` with `project-memory/scripts/dimension-options-r90/work/render-frames.py`, then run `python3 project-memory/scripts/dimension-r91/overlay.py`.

Requires Node, Python Pillow/NumPy, Mesa EGL/GLES2, and Noto Sans CJK. Uses the exact shared production modules and original CAD packets. Three logical viewports (288/361/398) each cover default, rear, end and cropped views. Ground references and annotations are schematic; catalog dimensions remain machine data. Static rendering is not native device performance proof.
