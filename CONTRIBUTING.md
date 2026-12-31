# Contributing to InkCrank

An especially useful contribution is a real reading from the [hand gauge](docs/bench.md). Record the shaft angle, cam axis, observed travel, roller diameter, material and printer or cutting method. An unexpected result is as useful as a perfect run.

## Reproducing a bug

Include the browser and version, operating system, drawing type, view and approximate shaft angle. If the issue is geometric, a small original SVG or a pair of generated cam meshes is helpful. A shared link can reconstruct your drawing. Keep signatures, private logos and other sensitive artwork out of public issues.

## Development

Use Node.js 22.18 or later. Run `npm ci` and `npm run dev`. Keep numerical geometry independent of the DOM and the scene graph. The two-cam replay should continue to work from Node.

- Add a small reproducible test for motion, sampling or interchange changes.
- For UI changes, check keyboard input, a narrow viewport, Chinese labels and reduced motion.
- Run `npm test` and `npm run build`. To run browser checks, install the browsers with `npx playwright install chromium webkit` and use `npm run test:browser`.
- If you change the demo profiles or the gauge, run `npm run examples` and check the generated figures.
- Contributions are accepted under the project’s MIT license. Include the origin and license of any new third-party material.
