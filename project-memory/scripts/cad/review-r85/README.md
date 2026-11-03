# R85 source-geometry QA

These two images use original CAD vertices and display-layer transforms. Software triangle rasterization provides approximate shading without the browser texture renderer; this is not WebGL, WeChat-native, or user-acceptance evidence.

From the repository root, run `node project-memory/scripts/cad/review-r85/export-geometry.cjs`, compile `render-geometry.cpp` with a C++17 compiler, and use its documented command-line inputs to rasterize the exported geometry. Set ENE_PROJECT_ROOT and QA_OUT if running elsewhere. Geometry packets remain unchanged. See history/R85-VALIDATION.json for the independent assembly and dimension tests and the managed-browser WebGL limitation.
