# haasui-falcon-app

面向从零开发者的有道词典笔 Falcon / Vue / QuickJS 应用开发 skill。包含自包含的开发方法、起步模板和离线工具，无需其他业务项目。

适用于最小应用开发、RK/CVI/RV1106 三端共建、多机型适配，以及输入法、native、显示媒体和性能问题排查。已附 8 个机型的历史实测配置与可运行兼容代码，可先离线开发，缺失或冲突的部分再针对性探测。SDK、构建器、QuickJS 编译器与交叉工具链需按目标固件自行准备；随附 SDK 示例不代表所有固件 ABI。

## 安装和使用

已安装 Node.js 和 npm 时，可使用 [Skills CLI](https://github.com/vercel-labs/skills/blob/main/docs/commands.md#skills-add) 一条命令安装，按提示选择 AI 工具和安装范围：

```sh
npx skills add Magniswan/haasui-falcon-app
```

直接全局安装给 Codex、跳过安装提示：

```sh
npx -y skills add Magniswan/haasui-falcon-app --skill haasui-falcon-app --agent codex --global --yes
```

也可下载 [分发 ZIP](dist/haasui-falcon-app.zip)，解压后将 `haasui-falcon-app` 文件夹放入所用 AI 编程工具的 skills 目录。Codex 可放在 `~/.agents/skills/`；其他工具按其 skill 安装方式处理。

也可将本项目克隆到 skills 目录下的 `haasui-falcon-app` 文件夹。入口为 [SKILL.md](SKILL.md)，在对话中使用 `$haasui-falcon-app`，例如：

> 使用 $haasui-falcon-app，从零创建一个词典笔待办应用，先确认固件和屏幕，再实现页面、存储和系统输入法。

> 使用 $haasui-falcon-app，将现有应用整理为 RK/CVI/RV1106 共用源码、独立 native 和能力配置的构建方案。

## 开发参考

| 内容 | 文档 |
| --- | --- |
| 环境准备、最小页面、首次安装 | [从零起步](references/getting-started.md) |
| 8 个已知机型、配置复用与现成兼容代码 | [兼容套件](references/compatibility-kit.md) |
| Vue、系统键盘、存储、网络和生命周期 | [Falcon runtime](references/falcon-runtime.md) |
| 共用源码、目标配置、能力裁剪、防串包 | [三端共建](references/multi-target-build.md) |
| 只读探测和设备画像 | [设备 profiling](references/device-profiling.md) |
| 几何、旋转、触控和机型差异 | [多机型适配](references/multi-model-adaptation.md) |
| 工具链、ABI、导出与所有权 | [Native JSAPI](references/native-jsapi.md) |
| DRM/KMS、Wayland、framebuffer、RGB565 和音频 | [媒体与显示](references/media-kms.md) |
| 包检查、独立安装器和可靠更新 | [AMR 与更新](references/packaging-updates.md) |
| 黑屏、输入返回、触控偏移和重连 | [排障](references/troubleshooting.md) |
| 低资源优化、测量和回收 | [性能诊断](references/performance-diagnostics.md) |

`templates/` 包含最小 App/BasePage/Vue 页面、mock、C++17 JSAPI 示例、显式目标构建脚本和 profile 验收记录。`templates/src/compat/` 提供 X6 Pro、P5、Space One、Space X、X5、S7P、A6 Pro、A7-2 的配置，以及 viewport、旋转、触控和矩形转换。纯 JS UI 无需加入 native 示例；在 `device-settings.js` 选择目标即可开始构建。

例如无需先做真机探测，在 `src/device-settings.js` 选择：

```js
export const DEVICE_SETTINGS = { model: 'X5' };
```

之后可按 [兼容套件说明](references/compatibility-kit.md) 接入已有运行时配置，自动覆盖参考布局；未知字段不影响已知的 UI 能力，只有用到对应底层能力时再补齐。

## 离线检查

AMR 检查工具只依赖 Python 标准库；兼容代码测试需要 Node 18+，无需连接设备：

```sh
python scripts/test_inspect_amr.py
python scripts/inspect_amr.py path/to/app.amr --appid YOUR_APPID --version 1.0.0
python scripts/inspect_amr.py path/to/native-app.amr --arch aarch64
node --test scripts/test_compat.cjs
```

检查器验证 ZIP 路径、manifest 内容证书、文件大小/MD5、ELF class/machine，并输出整包 SHA-256。它不验证发布签名、执行字节码或证明 libc/动态符号和真机兼容。

兼容套件包含离线行为测试，并已使用 X5、Space X 预设完成最小 UI 的本机生产打包与 AMR 检查。机型记录可直接作为参考配置，运行时实际配置优先；已有真机证据按固件和能力范围复用，仅对新目标、改动路径或冲突补充验收。

## 贡献真机经验

欢迎将新机型/固件适配、失败案例、输入法或显示差异、性能测量和文档修正整理为 PR，让后续开发者少走弯路。只验证部分能力也可以贡献，请明确已测与未测范围。

提交前阅读 [贡献说明](CONTRIBUTING.md)，按 [PR 规范](references/contributing.md) 提供可复现且脱敏的材料；[真机记录模板](templates/contributions/hardware-report.md) 可直接复制。纯文案贡献不要求额外真机测试。

## 许可

本项目原创代码、工具和代码模板采用 **MIT**；原创说明文档采用 **CC BY 4.0**，文档中的原创代码片段也可按 MIT 使用。这是按内容分区的授权，不是全项目任选其一。

详见 [授权范围与署名示例](LICENSE.md)、[MIT 全文](LICENSES/MIT.txt)、[CC BY 4.0 全文](LICENSES/CC-BY-4.0.txt) 和 [第三方声明](THIRD_PARTY_NOTICES.md)。第三方 SDK 保留原版权/许可，部分文件的授权范围仍需向有权上游确认；本项目的新许可不覆盖该部分。
