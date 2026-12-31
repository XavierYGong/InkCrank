# InkCrank

**画一笔，让两枚凸轮记住它。** 黄铜轮控制笔尖左右移动，红铜轮控制上下移动。两枚凸轮同步转过一圈，刚才画歪的那个角也会跟着回来。

[**在线体验 ↗**](https://xavierygong.github.io/InkCrank/?lang=zh) · [下载离线版](https://github.com/XavierYGong/InkCrank/releases/latest/download/InkCrank.html) · [12 秒演示](https://github.com/XavierYGong/InkCrank/releases/latest/download/InkCrank-demo.mp4) · [English](README.md)

[![机械绘图机画出花结，机芯沿轴向分离，再重新组装](media/inkcrank.webp)](https://xavierygong.github.io/InkCrank/?lang=zh)

## 试着从两枚零件里读出一幅画

下载[这对凸轮](https://xavierygong.github.io/InkCrank/two-cams.zip)，在[绘图机](https://xavierygong.github.io/InkCrank/?lang=zh)里点「导入」，直接选择 ZIP。慢慢拨动上方的 X 凸轮，看看纸上会出现什么。

包里只有两份二进制 STL，连 80 字节的文件头都已清空。图案由一条连续的线构成，程序只需读取两块零件的外缘就能复画。遇到多个分开的笔画，程序会另外用 `lift.csv` 记录何时抬笔。

还可以看一看[两块零件如何画出一颗星](https://xavierygong.github.io/InkCrank/?lang=zh&art=star)，或直接[下载五角星的凸轮](https://xavierygong.github.io/InkCrank/star.zip)。

也可以在本地仓库运行下面的命令，直接从网格生成动画。

```sh
npm ci
npm run replay -- public/two-cams.zip replay.svg
```

## 做一张属于自己的 GitHub 主页动画

1. 点「手绘」画几笔，或点「文字」输入名字。小写英文可以连笔，中文使用本机字体的轮廓。「导入」支持 SVG 路径和高对比度的 PNG、JPEG、WebP。
2. 选好墨色，拖动主轴刻度或位移曲线，检查任意一段运笔。
3. 点「导出 → README 动画」，把 `inkcrank.svg` 和 `README.md` 放在同一目录，再粘贴这一行。

```md
[![我的机械绘图机](./inkcrank.svg)](https://github.com/XavierYGong/InkCrank)
```

动画保存在单个 SVG 里，无需外部脚本或渲染服务。下面这幅是[工程蓝图模式](https://xavierygong.github.io/InkCrank/?lang=zh&art=hello&view=plan)生成的效果。

[![机械绘图机在蓝图上写下 hello](media/hello.svg)](https://xavierygong.github.io/InkCrank/?lang=zh&art=hello&view=plan)

点「分享」会生成一条带有凸轮轮廓、抬笔时序和墨色的链接。文件只在你的设备上处理。拿到链接的人可以复原笔迹，建议用涂鸦代替真实签名。

## 机芯里发生了什么

[![机芯的爆炸视图，标出凸轮、小齿轮、笔和纸台](media/exploded.png)](https://xavierygong.github.io/InkCrank/?lang=zh&art=hello&view=exploded)

- **一圈分成 2,048 个位置。** 每个位置的两条半径分别控制一个坐标。齿条、小齿轮和卷筒将从动件的 1 mm 行程放大为笔尖的 5 mm 位移。
- **屏幕复画与实体打样。** 理想尖顶能进入狭窄的凹槽，直径 4 mm 的滚轮可能跨过去。打样时，算法会给急弯分配更多转角，调整整体行程，沿法线偏移得到实际切割轮廓。
- **反向验证。** 另一套算法让虚拟滚轮沿切好的轮廓运动。每次导出，程序还会从 STL 的三角形坐标反算笔尖位置，核对误差。
- **三维交互。** 拖动旋转、滚轮缩放，按住 Shift 拖动平移。打开[爆炸视图](https://xavierygong.github.io/InkCrank/?lang=zh&view=exploded)，滚轮可以控制拆解程度。支持 H.264 编码的浏览器还能导出 12 秒无声 MP4。无法启用 WebGL 2 时会自动切换到二维绘图机。

## 制作凸轮

在「机械参数」里点「试运行」，先看滚轮能画出的尺寸和细节。下载 ZIP 后可以拿到两枚实体凸轮的 STL、原尺寸 SVG 和 DXF、抬笔表、几何检查结果，以及一套手动检测夹具。

**实物进度**　凸轮和夹具通过了数字几何检查，尚未经过实物试印、装配和摩擦测试。夹具用于逐枚测量凸轮行程。完整的二维绘图机还需要机架、传动和抬笔机构。[夹具说明](docs/bench.md#中文装配说明) · [算法与验证](docs/mechanics.md)

## 本地开发

使用 Node.js 22.18 或以上版本，无需账号、密钥或模型文件。

```sh
git clone https://github.com/XavierYGong/InkCrank.git
cd InkCrank
npm ci
npm run dev
```

- `npm run build` 构建静态网站，并生成可双击运行的 `dist/InkCrank.html`。
- `npm test` 测试运动学、路径、数据格式和网格回读。
- `npm run examples` 重新生成凸轮挑战和蓝图动画。
- `npm run replay -- X.stl Y.stl lift.csv out.svg --blueprint` 用原尺寸 STL 文件和抬笔时序生成动画。
- 先运行 `npx playwright install chromium webkit`，再运行 `npm run verify`，可完成构建和跨浏览器测试。

欢迎带着实测的凸轮行程、加工公差或复画误差来[参与项目](CONTRIBUTING.md)。

[MIT 许可](LICENSE) · Xavier Gong · [第三方声明](public/NOTICE.txt)
