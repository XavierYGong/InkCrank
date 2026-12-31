# How a cam remembers a line

[Open the machine](https://xavierygong.github.io/InkCrank/) · [Hand gauge](bench.md) · [Source](../src/core/solver.ts)

A smooth wheel normally gives you steady motion. If you cut the radius a little shorter in one sector, a follower touching the edge moves inward at that point in the turn. InkCrank writes two coordinates into that change of radius. Time is the shaft angle.

![An exploded instrument showing the two cam profiles and their transmission](../media/exploded.png)

The rendered machine is a kinematic illustration. It animates the parts from computed motion. The printable output consists of the cam plates and a separate measuring jig. It does not attempt to solve loads, elasticity, backlash, bearing life or the structural design of the virtual chassis.

## From input to one revolution

The path compiler translates and uniformly scales the input into a 120 × 116 mm envelope. Screen coordinates increase right and down. It samples 2,048 equally spaced shaft angles. One station spans 0.17578125°. One or more pen-down intervals share this circle with pen-up travel. A quintic ease makes the travel velocity and acceleration vanish at its endpoints.

For point mode, position along an ink stroke follows polyline length. The [scheduler](../src/core/schedule.ts) preserves stroke order and allocates a minimum number of intervals per move. Open strokes include a return so that the first and last positions meet at the seam. The separate pen gate is a bit for each outgoing interval. Without that bit, the pen would draw the return as well.

Imported SVG paths and basic geometric primitives are flattened locally. Groups and local `use` transforms are supported. Styles, embedded text, masks, filters and nested viewports can change the result. Convert elaborate artwork to a few paths before importing. Raster imports use marching squares and keep holes. Lettering uses an original connected lowercase alphabet or contours traced from the system font. A single turn supports up to 80 strokes and 48,000 source vertices. Fine features can be lost in sampling well before either limit.

## From radius to pen position

Let $x,y$ be the desired displacements in millimetres, $R=27.5$ mm the nominal follower-centre radius, and $G=27/5.4=5$ the ratio of drum radius to pinion pitch radius. The two pitch radii are

$$
r_X(\theta)=R-x(\theta)/G, \qquad r_Y(\theta)=R+y(\theta)/G.
$$

The X cable leaves the top of its drum. The Y cable runs over a return sheave, reversing the sign. At each station the rack displacement is $r-R$ and the drum rotates through $-(r-R)/5.4$ radians in the plan. A full turn advances both cams clockwise. Their local CAD coordinates use positive counterclockwise angles and positive Y upward.

An ideal point follower can read the raw radius directly. In this mode a five-millimetre change in radius produces 25 mm of pen travel. The sharp, rapidly changing profiles are useful for the screen. Open **Mechanics** before making a physical part.

## Fitting a roller

A roller rides on the **envelope** of the rim. Simply subtracting its radius at every angle moves the contact point in the wrong direction on a slope.

Write the desired centre path as $P=r(\cos\theta,\sin\theta)$ with radius derivative $r'$ per radian. The signed pressure angle satisfies $\tan\alpha=r'/r$. The radius of curvature of a convex pitch segment is

$$
\rho=\frac{(r^2+(r')^2)^{3/2}}{r^2+2(r')^2-rr''}.
$$

If the denominator is nonpositive, the segment is flat or concave for this test. A positive radius too close to the roller radius risks undercutting. These definitions follow standard translating-follower geometry. [Iowa State University, analytical profile design](https://www.engineering.iastate.edu/~gkstarns/me325/cams_analytical.pdf) · [Carnegie Mellon, Introduction to Mechanisms, chapter 6](https://www.cs.cmu.edu/~rapidproto/mechanisms/chpt6.html)

### Why the drive slows down at corners

At a constant shaft speed, giving a bend a larger share of a revolution slows the pen through that bend.

1. The [feed planner](../src/core/feed.ts) starts with a smoothed spatial path, estimates its unit tangent and curvature, and limits the rate of motion for both axes. It uses the more restrictive axis at each station.
2. Angular acceleration bounds are based on a conservative radial-curvature bound. A forward pass accelerates away from the previous corner, then a backward pass brakes before the next one. Two laps propagate the limits across zero. Pen transitions have their own boundaries.
3. The solver integrates the angular budget, resamples the path and snaps whole gate intervals to the new stations. Rounding whole runs prevents one extra stroke at the seam.
4. For several circular Gaussian bandwidths it bisects the common travel scale against measured pressure and convex curvature. A score trades usable size against deviation. This is a bounded numerical search, with no claim to global optimality.
5. For roller radius $a=2$ mm, the contact surface follows $Q=P-aN$, where $N=(P'_y,-P'_x)/\lVert P'\rVert$. The [offset implementation](../src/core/contact.ts) rejects folds in the polar angle and intersects the resulting polygon with the uniform sampling rays.

The 30° pressure target and 2.7 mm minimum convex pitch radius are InkCrank design choices for a first prototype. A sampled pass cannot predict what a particular tool, bearing or spring will tolerate.

### What the numbers mean

The table records a run of the example paths through the interactive pipeline. For each example, the point profile is read back first, then the recovered strokes are fitted to a 4 mm roller.

| Artwork | Retained scale | Peak pressure | Smoothing RMS, mm | Peak radial residual, mm |
| --- | ---: | ---: | ---: | ---: |
| Rosette | 24.1% | 29.88° | 0.020 | 0.00073 |
| Hello | 42.6% | 29.43° | 0.050 | 0.00066 |
| Cat | 71.2% | 29.88° | 0.041 | 0.00083 |
| Trefoil | 89.2% | 29.88° | 0.005 | 0.00049 |
| Butterfly | 54.1% | 29.69° | 0.048 | 0.00105 |
| Heart | 76.2% | 29.88° | 0.038 | 0.00065 |

Smoothing RMS compares the fitted coordinates to the equally scaled reference on the same time map. It includes travel. It excludes the intentional size reduction. The radial residual is the largest absolute difference between desired and independently recovered roller-centre radii. These are numerical measurements. Neither value estimates the accuracy of a printer.

## Reading the cut part

The inverse solver receives only the cut polygon and the follower radius. It sweeps the roller inward along each sampling ray. Each segment contributes the outward offset of its straight span and circular caps at its vertices. The outermost intersection is the first physical contact, including where the roller bridges a notch.

The fit is checked against the pressure and curvature targets, the hub web, and a conservative gap between each rim, the case well, the neighbouring cam and the cable drum. The minimum sampled hub web is 1.5 mm, minimum radial gap 1 mm and maximum radial residual 0.01 mm. The casing figures use bounding circles. This check does not cover collisions between every part of a full machine.

The [mesher](../src/geometry/solid.ts) splits the polar rim into 128 sectors around a regular inner ring. This preserves all 2,048 boundary samples even when a general polygon triangulator might elide a collinear vertex. The remaining cap is triangulated around the shaft bore, drive pin and Y identifier.

The exporter checks for folded triangles, duplicate oriented edges and open seams. The [STL reader](../src/geometry/cams.ts) then reconstructs the profile from the triangle vertices. It ignores all 80 bytes of STL header, identifies Y by a smaller witness hole and validates the datum. A maximum per-axis difference greater than 0.0001 mm after the binary round trip stops export.

The reader expects the original InkCrank alignment, height, bores and sample angles. A transformed mesh, a slicer project or a scan of a print is unsuitable. Opening **Mechanics** on an imported drawing fits the recovered trace again. Keep the original STL files when you want exact copies of those parts.

## Sharing and rendering

- The IC1 URL fragment contains a follower-mode byte, two differential tables of radii rounded to micrometres, the bit-packed gate and a checksum. Deflate and URL-safe Base64 keep the link compact. Ink colour is a query parameter. The fragment stays client-side, but anyone receiving the URL can read it. It is not encrypted.
- The renderer builds the model from dimensions in [machine.ts](../src/core/machine.ts). It batches rigid subassemblies by material, lights them with a procedural studio environment, and estimates local occlusion using camera-space depth. The ink is a triangle ribbon whose draw range follows the same shaft phase as the gears.
- The [SVG renderer](../src/render/blueprint.ts) puts keyframes and paths into one script-free file. The browser does not need access to this repository to draw it.
- The optional [film renderer](../src/render/film.ts) renders 360 frames by index. A WebCodecs encoder returns AVC samples and the decoder configuration record. A small [single-track MP4 writer](../src/io/movie.ts) puts the movie header ahead of the frame data. [W3C AVC registration](https://www.w3.org/TR/webcodecs-avc-codec-registration/) · [Apple sample tables](https://developer.apple.com/documentation/quicktime-file-format/sample_table_atom)

## Reproduce the checks

```sh
npm ci
npm test
npm run examples
npm run replay -- public/two-cams.zip wheel-proof.svg
npm run replay -- public/two-cams.zip gauge.csv
npx playwright install chromium webkit
npm run verify
```

The numerical suite includes an eccentric circle with a known analytical solution, a deliberately narrow notch, the 360° seam, an 80-stroke case, raster holes, malformed inputs and binary round trips. The browser suite covers drawing, text, file ingestion, export, shared links, reduced motion, the offline build and the WebGL fallback.
