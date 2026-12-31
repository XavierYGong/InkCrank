# Measure one cam at a time

[中文装配说明](#中文装配说明) · [Geometry](mechanics.md) · [Open InkCrank](https://xavierygong.github.io/InkCrank/)

The small hand gauge lets you compare a real roller's travel with the numerical profile before building a plotter. It measures a single coordinate. It has no motor, spring, pen or automatic lift. The CAD files have passed digital checks. A physical assembly has not yet been verified.

![Plan view of the hand gauge with the X plate, a movable follower, index hole and guide rails](bench.svg)

Choose **Export → Make a cam pair → Download ZIP**. The ZIP includes both plates, the reusable gauge parts in `jig/`, a true-size paper scale, a bilingual assembly sheet, DXF and SVG outlines and the fitted program’s pen gate. Use the supplied `gauge.svg` for scale. The illustration above is only a reference.

## Parts and stock

| Part | Qty | Nominal dimensions |
| --- | ---: | --- |
| X and Y plates | 1 each | 4 mm thick, Ø6.2 mm bore, Ø2.2 mm datum |
| Base | 1 | 162 × 100 × 5 mm |
| Pedestal | 1 | 54 × 28 × 5.8 mm |
| Rails | 2 | 54 × 9.4 × 3.5 mm |
| Bridges | 2 | 12 × 28 × 2.5 mm |
| Slider | 1 | 8 mm wide, 3 mm thick, 50 mm index offset |
| Washer and knob | 1 each | 1 mm and 8 mm thick |
| Smooth pivot with retainers | 1 | Ø6 mm, free-running fit |
| Index dowel | 1 | Ø2 × 11 mm |
| Free-running roller or sleeve | 1 | Ø4 mm outside, Ø1.5 mm inside, 2 mm high |
| Roller pin with shims | 1 | Ø1.5 mm |
| Screws, washers and nuts | 4 sets | M3 × 25 mm |

## Assembly

1. Print flat, in millimetres at 100%. Check a test bore and a sliding fit before committing to every part. If cutting from sheet, compensate for your tool radius or kerf.
2. Stack the pedestal, rails and bridges on the four right-hand holes. The rails sit 18 mm apart on centre. The 8.6 mm channel leaves 0.3 mm nominal side clearance for the slider. Raise the base on blocks to clear the fasteners.
3. On the left pivot, stack the washer, one cam and the knob. The extra small bore identifies Y. Align the common datum holes with the dowel. Mark a radial line through the dowel, pointing right at 0°.
4. Feed the wide end of the slider through the channel. Mount the roller under the narrow end. Its centre should be 3 mm above the top of the base, in the cam mid-plane. Check that the slider clears the cam and the knob throughout a full turn.
5. Check the 50 mm reference on the printed scale. The gauge zero is 123.5 mm from the left edge of the base. That is 46 mm to the pivot, 27.5 mm to the nominal roller centre and another 50 mm to the index hole. The value at 0° can be nonzero.

## Compare readings

Turn clockwise slowly by hand. Keep gentle pressure toward the cam. Stop if it binds. Take readings at the same angles on both plates. The X reading is multiplied by −5 and the Y reading by +5 to obtain rightward and downward pen travel.

Generate an expected table from the two exported meshes in your kit.

```sh
npm run replay -- path/to/inkcrank-cams.zip expected.csv
```

The table contains 2,048 stations. Every 256th station advances 45°. Record the printer or cutter, material, actual roller diameter, measured bore sizes, angle and observed travel. Friction, backlash and clearance are useful findings even when the trace looks good.

## 中文装配说明

这是一个逐枚测量凸轮的手动夹具。通过数字几何检查后，还需实际打样验证摩擦、公差和装配。它不含电机、弹簧、画笔或自动抬笔机构。

1. 打开「导出 → 制作凸轮套件 → 下载 ZIP」。按毫米、100% 比例平放打印。两根导轨和两根横梁各需打印两件。先试印孔径和滑动配合。
2. 将垫台、导轨、横梁依次放在底座右侧四个安装孔上，用四套 M3 × 25 mm 紧固件固定。导轨中心距 18 mm，通道净宽 8.6 mm，滑杆两侧各余 0.3 mm。垫高底座，给螺母留出空间。
3. 左侧用直径 6 mm 的光轴依次穿过 1 mm 垫片、4 mm 凸轮和 8 mm 旋钮。X、Y 两轮均有定位孔，Y 轮多一个识别小孔。用直径 2 mm、长 11 mm 的销对准旋钮和凸轮。沿定位孔方向标记零度线，零度时指向右边。
4. 滑杆宽端穿入通道，窄端下方装外径 4 mm、内径 1.5 mm、高 2 mm 的滚轮或套筒。用光销和垫片使滚轮中心高出底座上表面 3 mm，与凸轮中面齐平。
5. 打印套件内的 `gauge.svg`，用 50 mm 参考线核对比例。位移零点距底座左边缘 123.5 mm。角度为零时，位移不一定为零。
6. 用手轻推滑杆，让滚轮保持接触，缓慢顺时针转动。遇到卡滞立即停止。依次记录两轮相同角度下的位移。将 X 读数乘以 −5，Y 读数乘以 +5，即为笔尖向右和向下的位移。
7. 上方命令会直接从套件网格生成理论行程表。表中每隔 256 个位置相差 45°。对照实测时，请同时记录材料、加工方式、滚轮外径、孔径和卡滞位置。
