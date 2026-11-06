# R90 dimension annotation proposals

Five static, unapproved diagrams built from the accepted R89 production CAD. Runtime is unchanged. Original PNG identities and SHA256 are in `project-memory/history/R90-DIMENSION-PROPOSALS.json`.

From repository root, with Node.js, Python/Pillow/NumPy, Mesa EGL/GLES2 and Noto Sans CJK fonts:

```
node project-memory/scripts/dimension-options-r90/work/capture.cjs
python3 project-memory/scripts/dimension-options-r90/work/render-frames.py project-memory/scripts/dimension-options-r90/work/frames/cad-main.json project-memory/scripts/dimension-options-r90/work/frames/cad-side.json project-memory/scripts/dimension-options-r90/work/frames/cad-end.json project-memory/scripts/dimension-options-r90/work/frames/cad-top.json project-memory/scripts/dimension-options-r90/work/frames/cad-platform.json
python3 project-memory/scripts/dimension-options-r90/work/draw_options.py
```

Outputs go under this directory's `deliver/`. The top view uses a true orthographic top projection; all other geometry, materials and surface normals are unchanged production data. Static figures do not demonstrate arbitrary-angle interaction or mobile performance. User selection is required before applying a design to the mini-program.
