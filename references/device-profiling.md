# 设备画像与有界探测

先查 [兼容套件](compatibility-kit.md) 中的已知 profile 和本项目保存的配置，复用已知尺寸、方向、ABI 与兼容策略。以下命令是补缺工具，不是每次开发的前置清单；不要仅因没有接设备就停止编码、布局测试或交叉构建。

仅在型号/固件未覆盖、运行时值与记录冲突、底层 ABI/媒体路径改变或正在定位硬件症状时，收集与问题有关的字段。已有同固件观察记录无需重新证明；普通 UI/业务修改不要求重查 DRM、音频或完整系统环境。

记录商业型号、产品代号/SKU、固件、Falcon/QuickJS、CPU/ELF、libc/loader、屏幕、触控、输入法和可用媒体栈。SKU 和 ADB product 字串仅是标签，不能直接推导硬件兼容性。

## 最小探测

先 `adb devices -l`，多设备指定 serial。只读操作也保持有界；命令不存在作为记录，不通过安装系统工具或重启解决。

```sh
adb shell uname -m
adb shell uname -r
adb shell "cat /etc/os-release 2>/dev/null"
adb shell "head -n 40 /proc/cpuinfo"
adb shell "command -v miniapp_cli; command -v gst-inspect-1.0"
adb shell "miniapp_cli --help 2>&1"
adb shell "test -f /etc/miniapp/resources/cfg.json && cat /etc/miniapp/resources/cfg.json"
adb shell "test -f /proc/device-tree/compatible && cat /proc/device-tree/compatible"
```

配置路径因固件而异，先查已知路径，再限定目录查找。不要递归扫描整个 `/sys`、倾倒全环境或把完整设备日志写进公开文档。输出只提取屏幕/版本/能力，去掉设备身份与凭据。

`uname` 不证明用户态 ABI。拉取一个已知系统 ELF 到开发机，用 `file`、`readelf -h/-l/-d` 检查 class、machine、loader 与 DT_NEEDED；共享库本身可能没有 PT_INTERP，loader 从系统可执行文件读取。再核对 libc/GLIBCXX 和所需符号版本。不要假设 Linux 设备有 Android `getprop` 或 GNU `ldd`。

## 屏幕与输入

分别记录：

- 应用逻辑宽高及 viewport 单位。
- Falcon 原生可见区域、screen/video direction 与 offset。
- 物理面板/DRM mode，以及可见区域在面板的位置。
- framebuffer 格式、stride、buffer 数。
- 页面自身是否旋转；触摸事件 `pageX/pageY`、`screenX/screenY` 的坐标系。
- 显示后端：direct-drm、wayland、framebuffer、falcon-rgb565 或 unknown。

需要定位触控或新变换时，用独立页面显示点击点和原始坐标，测四角、中心、滑动；已有配置的常规开发可先用随附坐标测试。固件配置的 touch offset 不能直接当显示 offset，stride 不等于可见宽度。

## 系统能力

分别试 `global.startTextEdit` 与 `<textarea :softInputEnable="true">`：能否打开、UUID、确认/取消返回形态、close、页面 hide/show。记录 API 缺失、参数不支持与调用失败，不能混为“没有输入法”。

媒体任务才查询 GStreamer 元素、DRM 和音频设备。例如分别运行 `gst-inspect-1.0 mppvideodec`、`gst-inspect-1.0 kmssink`，查看 rotation 属性及版本；检查 `/dev/dri` 和有界 DRM sysfs。`modetest` 不存在时使用应用只读探针，不猜 plane。

## 保存结果

复制 [画像模板](../templates/profiles/device-profile.yaml)。将已观察值与未知值、构建结果与真机结果分开，绑定固件、包哈希和日期。画像是应用设计输入，不是授权修改固件配置的脚本。新固件出现 ABI/后端变化时新增画像，不覆盖老设备的已验证行为。
