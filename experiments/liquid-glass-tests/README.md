# Liquid-glass offscreen renderer checks

These checks run the experiment's real GLSL through a headless WebGL context and
read back rendered pixels. On Linux this is a desktop Mesa/software-rendering
check. It proves shader compilation, draw execution and deterministic pixel
properties in this environment; it does **not** prove WeChat, iOS, Android GPU,
or physical-device compatibility.

Install and run from this directory (a virtual environment is recommended):

```sh
python3 -m pip install -r requirements.txt
NODE_PATH="$CODEX_PRIMARY_RUNTIME_NODE_MODULES" node scene.test.cjs
python3 test_offscreen.py
```

The test writes PNG evidence under the ignored `artifacts/` directory.
The test fails rather than silently falling back to mocked pixels when a real
headless WebGL context cannot be created.

`scene.test.cjs` executes the experiment's real `buildScene` implementation
with `@napi-rs/canvas` and the bundled factory photograph. It emits `photo`,
`grid`, and `ice` backdrops. `test_offscreen.py` then renders those fixtures at
375×650 with `navY=528`, in addition to its synthetic pixel assertions.

## Native pipeline and adaptive selection

Run `NODE_PATH="$CODEX_PRIMARY_RUNTIME_NODE_MODULES" python3 test_native_pipeline.py` after the Node fixtures. This replays production renderer.js GL commands through Mesa, validates the native-resolution navigation band, and checks similar-gray, white, and colored dock backgrounds against the conditional pill palette. The page and lens tests verify the 340ms non-overshooting recovery separately. These remain desktop checks, not device acceptance.
