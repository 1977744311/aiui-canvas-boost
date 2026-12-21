# Mono3D 画面核对

[English](inklab.md) · **简体中文**

2026-12-20（北京时间）。InkLab 使用两个 Ink Web 运行时执行同一组坐标、相机和输入。这里检查接入行为与画面，模拟器的提交次数不作为眼镜的显示帧率。

| 运行时 | 示例切换 | 四环 ABBA | 固定姿势外部截图 | 应用内首轮读回 | 应用内重复读回 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Ink 0.21.1](data/ink-0.21.1.json) | 9 步 | 16/16 段 | 32/32 一致 | 25/32 一致 | 32/32 一致 |
| [Ink 0.22.0](data/ink-0.22.0.json) | 9 步 | 16/16 段 | 32/32 一致 | 25/32 一致 | 32/32 一致 |

四环 52 步场景先切换测试顺序，再跑 ABBA。截图在模拟器外部提取。输入脚本与截图来自 InkLab，未模拟光学透视和系统合成时序。各项测试均未发生外网请求。

| 原生 Canvas · 96 段 | Wasm · 6,144 面 |
| --- | --- |
| ![四环线段](../docs/lines96.png) | ![四环网格](../docs/mesh6144.png) |

两张图来自 Ink 0.21.1 的 2.8 秒姿势，展示两种几何表现。每种几何只与自身的另一种交帧方式比较。图形由 [Mono3D 四环示例](../benchmarks/mono3d/LICENSE) 生成。

## 为什么保留两组像素测试

- **外部截图**。四种负载各取 0、0.37、1、2.8、4.25、6、8.3、10.5 秒。每个组合新建实例，重复画同一个姿势，提交第三帧后暂停。应用不读取画布像素。每版各取得 64 张 PNG，逐对核对完整文件的 SHA-256。32 对都相等，且 32 个直绘姿势的哈希各不相同。
- **应用内逐帧读回**。每个场景先直绘，后双缓冲。每种方式按同一序列连画两轮，在 `onSubmit` 按已提交的帧号读取整张画布的 RGBA。每一版本首轮有 7 对出现差异，分布在线段 96 的第 1、3、4 帧与线段 384 的前 4 帧，合计 56,764 个像素位置。两种 Wasm 负载都没有差异。相同姿势再跑一轮，全部一致。两种测试也有启动顺序、画布复用、取图时机的区别，现有结果不足以把差异归因于某一个因素。

另外，A 代表直绘，B 代表双缓冲。交换顺序并增加同一路径对照后，两版 Ink 都得到下表的结果。每行由独立页面运行。每个场景先运行表中左侧的方式两遍，再以右侧方式运行两遍，分别比较对应轮次。

| 读回顺序 | 首轮完全相同 | 首轮差异像素累计 | 重复后完全相同 |
| --- | ---: | ---: | ---: |
| AA 直绘 → 直绘 | 30/32 | 11,210 | 32/32 |
| AB 直绘 → 双缓冲 | 25/32 | 56,764 | 32/32 |
| BA 双缓冲 → 直绘 | 24/32 | 67,852 | 32/32 |
| BB 双缓冲 → 双缓冲 | 31/32 | 122 | 32/32 |

同一路径也出现了首轮差异。这个结果说明连续读回对测试条件敏感，仍不能确定渲染后端是否切换。所有差异仅发生在线段场景。

**需要逐帧读回的录制或像素分析工具应保留直绘对照。** 不要把读回测试和性能计时混跑。固定姿势的截图一致也不能证明运动中的每个展示时刻都一致。

## 复测

在项目根目录使用已安装的 InkLab 和 Node 22+。每次使用新的输出目录。示例中的运行时需在本机可用。只把场景加在生成的测试副本里。

```sh
lane=npm-ink-0.22.0
for pair in demo:switch bench:mono3d poses:poses pixels:pixels; do
  appName=${pair%:*}
  scenario=${pair#*:}
  app="dist/$lane-$appName"
  node scripts/prepare.mjs "$appName" "$app" || exit 1
  mkdir -p "$app/e2e/scenarios"
  cp "tests/inklab/$scenario.mjs" "$app/e2e/scenarios/"
  inklab-e2e "$app" --runtime "$lane" --scenario "$scenario" \
    --scenario-timeout 290000 --report-dir "dist/$lane-$scenario-report" --no-video || exit 1
done
node scripts/simulation.mjs "dist/$lane-switch-report" "dist/$lane-mono3d-report" \
  "dist/$lane-poses-report" "dist/$lane-pixels-report"
```

`pixels` 是诊断用例，流程结束只说明两轮读回都有记录。检查输出中的 `first`、`repeat` 和 `differentPixels` 判断像素差异。`poses.pairs` 同时列出两条路径的 PNG 哈希。新机器的编码结果可能不同，应先在同一次运行中做成对比较。

再做 AA、BA、BB 三种顺序时，用第四个参数选择顺序。每次生成并运行一份独立副本。

```sh
for order in AA BA BB; do
  dir="dist/$lane-pixels-$order"
  node scripts/prepare.mjs pixels "$dir" "$order" || exit 1
  mkdir -p "$dir/e2e/scenarios"
  cp tests/inklab/pixels.mjs "$dir/e2e/scenarios/"
  inklab-e2e "$dir" --runtime "$lane" --scenario pixels --report-dir "$dir-report" --no-video || exit 1
done
node scripts/simulation.mjs "dist/$lane-switch-report" "dist/$lane-mono3d-report" \
  "dist/$lane-poses-report" "dist/$lane-pixels-report" \
  "dist/$lane-pixels-AA-report" "dist/$lane-pixels-BA-report" "dist/$lane-pixels-BB-report"
```
