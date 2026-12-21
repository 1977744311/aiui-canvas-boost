# 在同一台眼镜上比较 Boost 版本

[English](README.md) · **简体中文**

[实测报告与数据](../../reports/versions.zh-CN.md) · [场景源码](workload.js) · [运行顺序](index.ink) · [直绘和双缓冲对照](../README.zh-CN.md)

A 固定用 v0.1.0，B 按场景换成新版本并开启相应功能。两边默认都开双缓冲。应用名为 Boost Lab，使用本地画布，无网络、相机或传感器权限。

## 生成对照包

在仓库根目录执行。需要 Node.js 22+ 和带版本标签的 Git 工作区。生成器从三个旧标签读取指定文件并核对 SHA-256，B 的 v0.4.0 来自工作区。要复现发布时的代码，请使用 v0.4.0 的检出目录。

```sh
git fetch origin --tags
npm run versions -- dist/normal
npm run versions -- dist/stress --stress
aix check dist/normal
aix check dist/stress
aix pack dist/normal -o dist/normal.aix
aix pack dist/stress -o dist/stress.aix
```

生成命令只写新目录。要逐字复原报告所用的旧测试页，常规版取提交 `40e9eaa`，高负载版取 `397375d`。两个包采用相同的四个 v0.4.0 库文件。当前生成器在两档负载都复用两张离屏画布，另为固定姿势检查加入细线保护。

## 采集真机时序

需要 Python 3.10+、ADB、已授权的 Android 12+ 眼镜、可用的 Perfetto FrameTimeline 和 AIUI 调试环境。用 `adb devices -l` 确认设备，把目标序列号存入本机的 `SERIAL` 变量。确认眼镜空闲、无投屏录屏，使用独立的调试应用名，避免覆盖已有应用。

```sh
inklab-device push dist/stress.aix --serial "$SERIAL" --page pages/index/index
inklab-device agents --serial "$SERIAL"
adb -s "$SERIAL" logcat -d -t 500 -s Ink:I | grep BV_
```

核对安装记录的包摘要、首帧和前台页面。等日志出现 `BV_READY ABBA compiler`。采集脚本会向前台发送一次 Enter，勿再手动触发。保持设备前台不变。每轮约 160 秒，依次执行以下命令。

```sh
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ab1.json
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ba1.json
node scripts/version-report.mjs dist/ab1.json dist/ba1.json
```

一组包括 ABBA 与 BAAB 两轮。第二轮还会倒转场景顺序。每轮 6 个场景，每场景 4 段，每段 6 秒。常规负载只需一组，换用 `normal.aix` 并另存结果。高负载报告合并两组，同一台眼镜、同一个包连续使用不同文件名采集。

```sh
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ab2.json
python3 -B benchmarks/versions/capture.py --serial "$SERIAL" --out dist/ba2.json
node scripts/version-report.mjs dist/ab1.json dist/ba1.json dist/ab2.json dist/ba2.json
```

[采集器](capture.py)按宿主进程筛选日志，复用[时钟与图层校验](../frame_timeline.py)。若实时日志缺少中间标记，仅当同一进程保留了完整的 50 个标记、首尾唯一匹配且所有已收标记按顺序匹配、时间差各不超过 10 ms 时，才从保留日志重新读取整轮。缺帧段、路径回退、时钟异常、切后台、功能未生效都会使采集失败。重开测试页，重新完成一整组。不要从失败的轮次挑出部分阶段。

`appFrames` 为采样窗口内的页面提交间隔数，`appNs` 为这些间隔的总时长。`gapsNs` 为系统合成间隔列表。诊断计数如 `inputs`、`updates`、`early`、`batch` 和 `layer` 覆盖整段。保留本地日志时可加 `--markers` 和新文件名。发布数据只需相对时间与计数。

## 单独比画面

等待 `BV_READY` 后执行。脚本会自动发送向下键、23 次 Enter、向上键。每个场景检查 0.37 和 2.8 秒两个时刻，等第 4 帧提交后暂停，比较整屏 PNG 的 SHA-256。默认只保存摘要。可用 `--local-screens` 指定一个新的私有目录排查系统浮层等干扰。

```sh
python3 -B benchmarks/versions/poses.py --serial "$SERIAL" --out dist/poses.json
node scripts/version-report.mjs --poses dist/poses.json
```

若日志为 `BV_PROBE unstable`，固定姿势检查让两边同用直绘并跳过静态底图缓存。此时只能确认保护路径的画面。性能测试仍要求走指定路径。测试后只卸载本次新装的调试包，按安装回执核对应用 ID。

## InkLab 复核

在生成的项目中复制[场景](../../tests/inklab/versions.mjs)。两个运行时分别保存报告，检查 `engine.log` 的 `BV_PROBE` 结果，并按相邻偶数与奇数编号逐对比较 24 张 PNG。场景通过表示顺序正确，像素比较需单独执行。

```sh
mkdir -p dist/stress/e2e/scenarios
cp tests/inklab/versions.mjs dist/stress/e2e/scenarios/
for runtime in 0.21.1 0.22.0; do
  dir="dist/report-$runtime"
  inklab-e2e dist/stress --scenario versions --runtime "npm-ink-$runtime" --report-dir "$dir" --no-video || exit 1
  for i in $(seq 0 2 22); do
    cmp "$dir/versions/pose-$i.png" "$dir/versions/pose-$((i+1)).png" || exit 1
  done
done
```
