# R83 connection and simultaneous-dimension review

The two user photographs show another machine variant. Use only the circled
platen connection, guard hinge, fixed sleeve and exposed polished piston as
references. Other EA geometry, hopper, carriage, colours and source packet stay
with the existing EA model. The short guard and sleeve length are explicitly
marked display derivatives, not a revised engineering CAD export.

Run each of the 32 `project-memory/scripts/ui/*.test.*` files individually
with Node, as the workflow does. The independent assembly test compares
decoded original and corrected coordinates. The annotation suite adds 216
independently projected three-axis views, including exact end-on directions.

For actual WebGL checks, set `ENE_PROJECT_ROOT`, `CHROME_BIN`, `REVIEW_FONT`
(a CJK OTF file) and a Node environment containing Playwright. Run
`component-qa.cjs OUTPUT_DIRECTORY` for production components, loading/retry,
lifecycle and all 13 scenes at three phone widths. Run `dimensions-qa.cjs
OUTPUT_DIRECTORY` for three simultaneous dimensions at 72 angles per width,
including exact end-on views and actual DOM bounds/collision assertions.
`render-review.cjs` and `render-close.cjs` render production decoded geometry;
set `QA_OUT` for their output and optionally `ENE_BEFORE_ROOT` for comparison.

The attached reports and internal review images are browser fixtures with
simulated wx file/package callbacks. They are not native phone performance,
Windows-startup verification or user aesthetic acceptance. No QR, device key
or signed image URL is kept here.
