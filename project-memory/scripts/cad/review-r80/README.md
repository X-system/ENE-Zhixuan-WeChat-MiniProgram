# R80 validation

Run the existing project-memory/scripts/ui suites first. `component-qa.cjs OUT` executes production components, native CAD decoder, rendering and lifecycle in Chromium. Set ENE_PROJECT_ROOT to the complete project, CHROME_BIN to Chromium, REVIEW_FONT to a local CJK font. It uses browser file/package fixtures, not WeChat device timings.

`home-qa.cjs` uses `r80-work/layout-{320,393,430}` produced by `project-memory/scripts/render-layout-review.cjs`, with scenes 01-home,12-home-ma,14-home-models,15-home-engineering at640/852/932 heights. Run it from the parent directory containing r80-work. The screenshot evidence remains internal QA, not user acceptance.

Original source packet hash is checked by cad-product.test.cjs. Assembly clearance against CAD418 is independently measured in cad-appearance.test.cjs; all injection source parts share the same rigid offset.
