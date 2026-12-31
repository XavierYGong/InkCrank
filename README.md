# InkCrank

**Draw a line. Two cams remember it.** InkCrank turns a sketch into two rotating metal profiles. One drives the pen left and right. The other drives it up and down.

[**Open the machine ↗**](https://xavierygong.github.io/InkCrank/) · [Download the offline app](https://github.com/XavierYGong/InkCrank/releases/latest/download/InkCrank.html) · [How it works](docs/mechanics.md) · [简体中文](README.zh-CN.md)

[![InkCrank draws a nine-loop rosette, separates into its mechanical layers, then comes back together](media/inkcrank.webp)](https://xavierygong.github.io/InkCrank/)

<sub>Rendered with InkCrank’s own MP4 exporter. [Watch the 12-second film](https://github.com/XavierYGong/InkCrank/releases/latest/download/InkCrank-demo.mp4) · [Still image](media/studio.png)</sub>

## Can you read a drawing from two wheels?

[Download these two cams](https://xavierygong.github.io/InkCrank/two-cams.zip). Open [InkCrank](https://xavierygong.github.io/InkCrank/), choose **Import** and drop in the ZIP. Turn the upper cam by hand to find out what the pair draws.

The archive holds two binary STL meshes. Even their 80-byte headers are blank. The drawing is a continuous line, so the only instructions are the shapes of the rims. For separate strokes, a small `lift.csv` file tells the pen when to leave the page.

For a second example, [watch a star appear](https://xavierygong.github.io/InkCrank/?art=star) or [take its two wheels apart](https://xavierygong.github.io/InkCrank/star.zip).

You can run the same experiment without a browser. With Node.js 22.18 or later, run these commands from a clone.

```sh
npm ci
npm run replay -- public/two-cams.zip replay.svg
```

## Put a machine on your profile

1. Choose **Draw**, **Type** or **Import**. Try a doodle, a name, an SVG path or a high-contrast PNG, JPEG or WebP.
2. Pick an ink colour. Drag the shaft scale or the X/Y graph to inspect any part of the stroke.
3. Choose **Export → README animation**. Save `inkcrank.svg` beside your README and paste the Markdown below.

```md
[![My InkCrank plotter](./inkcrank.svg)](https://github.com/XavierYGong/InkCrank)
```

The SVG contains its own animation, with no scripts, external fonts or hosted renderer. Here’s the [blueprint variant](https://xavierygong.github.io/InkCrank/?art=hello&view=plan).

[![Two cams drive a pen writing hello on a blue technical drawing](media/hello.svg)](https://xavierygong.github.io/InkCrank/?art=hello&view=plan)

**Share** makes a link from the two profiles, the lift timing and the ink colour. All processing runs on your device. Anyone with the link can reconstruct the marks, so keep real signatures private.

## Inside the movement

[![Exploded instrument with the cam plates, pinion, pen and paper labelled](media/exploded.png)](https://xavierygong.github.io/InkCrank/?art=hello&view=exploded)

- **One revolution, 2,048 stations.** The compiler allocates shaft angle to each stroke and return. A rack, pinion and drum give five millimetres of pen travel for every millimetre of follower travel.
- **Two ways to read a rim.** An ideal point follows fine details. A 4 mm roller can bridge a tight valley. The roller solver allocates more angle to corners, scales the motion and offsets the pitch curve along its normals.
- **An independent check.** A second algorithm sweeps a virtual roller against the cut polygon. Each STL export is decoded again from its triangle coordinates before the download starts.
- **Real-time 3D.** The model is built from code. Rotate it, zoom into the drive, pull apart the [exploded view](https://xavierygong.github.io/InkCrank/?view=exploded), or export a PNG. Browsers with H.264 WebCodecs support can render a silent, 12-second MP4. A working 2D plotter takes over if WebGL 2 is unavailable.

[Read the geometry and tests](docs/mechanics.md) · [Explore the solver](src/core/solver.ts) · [See the mesh reader](src/geometry/cams.ts)

## Try a physical cam

Use **Mechanics → Try this fit** to see what a roller can reproduce. Check the plot scale and the pressure angle before choosing **Download ZIP**. The kit includes two cam plates, true-size SVG and DXF profiles, lift timing, a geometry report and a printable hand gauge.

**Hardware status** — The plates and gauge are prototypes. Mesh geometry has been checked digitally. Physical printing, friction, tolerances and assembly remain unverified. The kit measures each cam separately. A working XY chassis and automatic pen lift require additional hardware. [Bench guide](docs/bench.md)

## Run locally

Node.js 22.18+ and npm are sufficient. There are no API keys, accounts, model weights or build-time image downloads.

```sh
git clone https://github.com/XavierYGong/InkCrank.git
cd InkCrank
npm ci
npm run dev
```

| Command | Result |
| --- | --- |
| `npm run build` | Static site in `dist/` and a self-contained `dist/InkCrank.html` |
| `npm test` | Numerical, mesh, path, file-format and round-trip tests |
| `npm run examples` | Regenerate the two-mesh challenge and the blueprint animation |
| `npm run replay -- X.stl Y.stl lift.csv out.svg --blueprint` | Read a pair of original InkCrank plates into an animated SVG |
| `npm run verify` | Run tests, build the app and exercise Chromium and WebKit |

For the browser suite, install the test browsers once with `npx playwright install chromium webkit`. The animation respects reduced-motion preferences. Use **Space** to play or pause, **← →** to step, **D** to draw, **F** to focus and **E** to export.

## Contribute

A particularly useful contribution is a measured trace from a real roller. Include your printer or cutter, roller diameter, plate dimensions, shaft angle and observed travel. Reproducible drawing and browser bugs are welcome too. [Contribution guide](CONTRIBUTING.md)

[MIT](LICENSE) · Xavier Gong · [Third-party notices](public/NOTICE.txt)
