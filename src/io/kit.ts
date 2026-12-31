import { strFromU8, unzipSync, zipSync, strToU8 } from 'fflate'
import { N, type Motion } from '../core/machine.ts'
import { fabricationChecks } from '../core/solver.ts'
import { binarySTL } from '../geometry/solid.ts'
import { readPair, camSolid, dxf, template } from '../geometry/cams.ts'
import { jig, jigCard } from '../geometry/jig.ts'

const instructions = `# InkCrank / IC1 · bench kit

The two rigid cam plates reproduce the fitted XY trajectory with
a 4 mm diameter roller. Test one plate at a time on the included hand gauge.
The bench parts measure displacement. The full virtual chassis, power train,
automatic pen lift and plotting gantry are outside this kit.

## Files

* X.stl and Y.stl are closed solids in millimetres. Use binary STL without
  rescaling. The extra small hole opposite the datum identifies Y.
* profiles.svg and profiles.dxf contain the same cutting outlines. X on the
  left, Y on the right. Account for the kerf and tool radius in your CAM setup.
* lift.csv is a pen gate, with 1 for ink and 0 for travel. Each row controls
  the segment starting at its station. No XY coordinates are in this file.
* checks.json records sampled geometry checks, measured before fabrication.
* jig/ contains one set of reusable bench parts. Print two rails and two bridges.
  All parts lie flat. The largest piece is 162 × 100 mm.
* With both unscaled STL files and lift.csv, InkCrank → Import replays the
  roller solution. The ZIP also works directly. For a continuous loop the
  two meshes alone suffice. Do not transform or re-mesh them before import.

## Nominal fit and assembly

1. Print flat at 100%. First check a bore and the slider on your machine.
   A starting point for FDM is a 0.4 mm nozzle, 0.16–0.2 mm layers and
   three walls. Allow for printer calibration, burrs and shrinkage.
2. Arrange the base with its 6.2 mm pivot on the left. Centre the pedestal
   on the four right-hand holes. Place a rail along each side (centre lines
   18 mm apart), leaving an 8.6 mm channel. Put the two bridges across them.
   Use four M3 × 25 mm screws, washers and nuts, one at each corner. Raise
   the assembly on blocks so the nut ends can clear the bench.
3. From the base upward, stack the 1 mm washer, one 4 mm cam, then the 8 mm
   knob. Align the holes 10 mm to the right of centre with a 2 mm × 11 mm
   dowel. Use a smooth 6 mm pivot and collars or equivalent, leaving free
   rotation. A threaded surface is a poor bearing. The small Y ID hole is
   on the left when the zero index points right. Add a thin radial pencil
   mark on the upper face, through the dowel axis, to read shaft angles.
4. Feed the slider's wide end through the channel from the cam side. Mount
   a free-running roller or sleeve (4 mm OD, 1.5 mm ID, 2 mm high) under
   the narrow nose on a 1.5 mm smooth pin. Shim its centre 3 mm above the
   base's upper face, in the cam mid-plane. The underside of the slider is
   5.8 mm above the base. Adjust clearances before turning.
5. Use light hand pressure toward the cam to maintain contact. Place the
   included paper scale along the upper rail. The index hole is 50 mm to
   the right of the roller. At a nominal 27.5 mm roller-centre distance,
   this hole is at x=123.5 mm from the left of the base. This is the gauge
   zero, which need not coincide with the zero angle of your drawing.
6. Turn clockwise by hand, slowly. If the follower binds, stop. Check one
   full revolution of each cam, reading the same shaft angles on each pass.
   Pen X = −5 × X gauge travel, pen Y = +5 × Y gauge travel (positive down).
   The down/up gate must be applied separately when tracing open shapes.

These are prototype parts, not a certified or physically tested assembly.
The contact solver checks the nominal sample geometry. It cannot predict
friction, spring force, tolerances, dynamic loads or print quality. Use a
hand-driven trial and measure the result before designing a powered system.

# 中文说明

此包提供两枚凸轮和一套手动量程夹具。夹具每次检测一枚凸轮。完整绘图架、
传动卷筒及自动抬笔机构不在本套件中。所有尺寸单位为毫米。

1. X.stl、Y.stl 厚 4，中心孔直径 6.2，定位孔直径 2.2，距中心 10。
   Y 轮另有一个直径 1.6 的识别孔。轮廓文件 SVG 和 DXF 供切割，
   需要按刀具或激光切缝单独补偿。保持 100% 比例，先试印配合孔。
2. jig 目录中的 rail 和 bridge 各打印两件，其他各一件。把底座的主轴孔放左边，
   在右侧四孔上叠加 pedestal、两根导轨和两根横梁，用四套 M3×25 紧固件固定。
   导轨中心线相距 18，净宽 8.6。垫高底座，给螺母留出空间。
3. 左侧依次放置 1 厚垫片、凸轮、旋钮，用直径 6 的光轴穿过并留转动余量。
   凸轮与旋钮右侧定位孔在零度时水平向右，插入直径 2、长 11 的定位销。
4. 滑杆宽端从左侧送入导轨，窄端下方用直径 1.5 的光销安装外径 4、内径 1.5、
   高 2 的随动滚轮或套筒。用垫片使滚轮中心高出底座上表面 3，滑杆下表面高 5.8。
5. 滑杆上第二个孔距滚轮中心 50。滚轮中心距主轴 27.5 时，此孔距底座左边
   123.5，此处为位移零点。将纸质标尺沿上导轨对齐。用手轻推保持接触，
   缓慢顺时针转动，若卡住立即停下。依次测两轮在相同角度下的行程。
   笔尖水平坐标为 X 表读数的 −5 倍，向下的纵坐标为 Y 表读数的 5 倍。
6. 在 InkCrank 的导入面板选择整个 ZIP，或同时选择两个原始 STL 和 lift.csv，
   即可从网格复画。CSV 仅标记落笔和抬笔。省略文件会全程落笔。
   本套件没有经过实物试印和装配验证，几何仿真不能预测摩擦、公差或受力。

https://github.com/XavierYGong/InkCrank/blob/main/docs/bench.md
`

function csv(m: Motion) {
  let text = 'station,down\n'
  m.program.down.forEach((d, i) => {
    text += i + ',' + d + '\n'
  })
  return text
}
function gate(data: Uint8Array) {
  const rows = strFromU8(data).trim().split(/\r?\n/)
  if (rows.length !== N + 1 || rows[0] !== 'station,down') throw Error('invalidProgram')
  return Uint8Array.from({ length: N }, (_, i) => {
    const row = rows[i + 1].split(',')
    if (row.length !== 2 || +row[0] !== i || !/^[01]$/.test(row[1])) throw Error('invalidProgram')
    return Number(row[1])
  })
}

export function kit(m: Motion) {
  const checks = fabricationChecks(m)
  if (!checks.ok) throw Error('cannotBuild')
  const a = camSolid(m, 0),
    b = camSolid(m, 1)
  const files: Record<string, Uint8Array> = {
    'X.stl': binarySTL(a, 'X'),
    'Y.stl': binarySTL(b, 'Y'),
    'lift.csv': strToU8(csv(m)),
    'profiles.svg': strToU8(template([a, b])),
    'profiles.dxf': strToU8(dxf([a, b])),
    'jig/gauge.svg': strToU8(jigCard()),
    'README.md': strToU8(instructions),
    'checks.json': strToU8(
      JSON.stringify(
        {
          units: 'lengths in mm, pressure and smoothing in degrees',
          stations: N,
          rollerDiameter: 4,
          gain: 5,
          sampledGeometryPassed: checks.ok,
          peakPressure: checks.maxPressure,
          minimumHubWeb: checks.minHubWeb,
          minimumPairGap: checks.minPairGap,
          minimumDrumGap: checks.minDrumGap,
          minimumWellGap: checks.edgeGap,
          fit: m.fit,
          verifiedOnHardware: false,
        },
        null,
        2,
      ),
    ),
  }
  for (const [part, shape] of Object.entries(jig())) {
    files['jig/' + part + '.stl'] = binarySTL(shape, part)
  }
  // Verify topology during STL construction, then independently check byte-to-motion fidelity.
  const replay = readPair([files['X.stl'], files['Y.stl']], gate(files['lift.csv']))
  for (const a of [0, 1])
    for (let i = 0; i < N; i++) {
      if (Math.abs(m.coords[a][i] - replay.coords[a][i]) > 0.0001) throw Error('cannotBuild')
    }
  return zipSync(files, { level: 6, mtime: new Date(2026, 0, 1) })
}

export function readKit(bytes: Uint8Array) {
  const entries = unzipSync(bytes, {
    filter: (file) => ['X.stl', 'Y.stl', 'lift.csv'].includes(file.name) && file.originalSize <= 650000,
  })
  if (!entries['X.stl'] || !entries['Y.stl']) throw Error('needPair')
  const down = entries['lift.csv'] ? gate(entries['lift.csv']) : undefined
  return { motion: readPair([entries['X.stl'], entries['Y.stl']], down), hasGate: !!down }
}
export async function readMachineFiles(files: File[]) {
  if (files.length === 1 && /\.zip$/i.test(files[0].name)) {
    return readKit(new Uint8Array(await files[0].arrayBuffer()))
  }
  const plates = files.filter((f) => /\.stl$/i.test(f.name))
  if (plates.length !== 2) throw Error('needPair')
  const csv = files.find((f) => /\.csv$/i.test(f.name))
  const down = csv ? gate(new Uint8Array(await csv.arrayBuffer())) : undefined
  const [a, b] = await Promise.all(plates.map(async (f) => new Uint8Array(await f.arrayBuffer())))
  return { motion: readPair([a, b], down), hasGate: !!down }
}
