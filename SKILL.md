---
name: haasui-falcon-app
description: Build Youdao Dictionary Pen Falcon/QuickJS mini-apps using reusable device profiles and compatibility helpers, then adapt uncovered firmware differences. Covers Vue UI, system IME, storage/network, shared RK/CVI/RV1106 builds, native JSAPI, display/media, AMR packaging, and targeted hardware troubleshooting. Includes offline starter templates and tests.
---

# 有道词典笔 Falcon 应用开发

用本 skill 从零建立应用，或维护已有 Falcon/Vue/QuickJS 应用。所需流程、已知机型配置、兼容代码和检查工具均随 skill 提供，无需其他业务项目。优先复用已有配置与证据，再由可用的运行时配置覆盖；只为未知、冲突或本次新增的能力补充验证，不要求开发者每次重新连接真机做全套探测。

## 开发路径

1. **先复用兼容套件**：读 [已知配置与兼容代码](references/compatibility-kit.md)，按型号/profile 选择随附配置，即使未接设备也可开始布局、编码和构建；已有固件配置时直接交给解析器。
2. **先跑页面再加能力**：按 [从零起步](references/getting-started.md) 设置 AppID/入口，复用 [运行时与系统 API](references/falcon-runtime.md) 的接口与状态机；仅对未知或修改过的固件 API 做针对性检查。
3. **覆盖多个平台**：读 [三端共建](references/multi-target-build.md)，共用业务源码，按目标隔离 ABI、native 依赖和能力资源。
4. **处理未覆盖差异**：现有配置不能覆盖或运行结果冲突时，再读 [设备画像](references/device-profiling.md) 和 [多机型适配](references/multi-model-adaptation.md)，只补充相关字段，保留旧 profile 行为。
5. **按需增加 native/媒体**：分别读 [Native JSAPI](references/native-jsapi.md)、[媒体与显示](references/media-kms.md)。普通工具应用不必引入播放器、KMS 或自绘输入法。
6. **检查并安装**：读 [打包与更新](references/packaging-updates.md)，检查最终 AMR，用目标固件 CLI 安装与显式页面启动。
7. **定位故障和验证性能**：按症状查 [排障](references/troubleshooting.md) 与 [性能诊断](references/performance-diagnostics.md)。

## 不可跳过的边界

- Falcon 是受限 Vue/QuickJS 宿主，不是浏览器或 Node；网页 CSS、DOM 和 Node API 不可直接搬用。
- 按 CPU、ELF、libc/loader、符号版本和固件后端选 native。AArch64/glibc、ARMv7/glibc、ARMv7/uClibc 分开构建；“ARM32”“Rockchip”或营销名称不足以判定兼容。
- 将屏幕与触控差异收口到 profile/adapter，不在页面散落型号分支，不把尺寸、plane、旋转或偏移写成跨设备常量。
- 静态导入的 native 导出是启动依赖；运行时 fallback 不能修复缺模块/缺导出。
- native 输入完成先离开 signal 栈，再关闭系统 IME，再派发异步业务结果；处理 UUID、重复、替换、取消和清理。
- 长异步采用 generation/cancellation，stop 幂等；按顺序失效回调、清 timer/订阅/队列、停止并回收 native/子进程。
- ADB 先确认设备，多设备显式 `-s <serial>`。不随意重启词典笔；出现 `login with 'adb shell auth' to continue` 时交人工认证。
- 源码测试、交叉构建、安装启动、解码、可见画面、物理触控、实际听音和发布分别报告。无设备时继续离线工作，但保留真机待验项。

## 随附资源

- `templates/src/`：最小 App、BasePage、单页和样式。先做纯 JS UI，再按需复制 native。
- `templates/src/compat/`：8 个已观察机型的 profile、配置优先级、viewport/页面旋转、触控与视频矩形转换。`templates/src/device-settings.js` 选择目标或接入已有配置读取器；不依赖业务 JSAPI。
- `templates/profiles/device-profile.yaml`：脱敏的设备与验收记录，不是可直接写入固件的配置。
- `templates/jsapi/`：C++17 JSAPI 骨架及 SDK 示例；用目标固件匹配的 SDK 核对接口和依赖。
- `templates/build.sh`、`templates/profiles/example.env`：显式工具链/目标构建示例。
- `templates/ci/build_for_DEVICE.yml`：可选 CI 示例，使用前设置依赖锁、Node 和工具链来源。
- `scripts/inspect_amr.py`：离线检查 AMR 路径、manifest 证书与 ELF 架构，输出 SHA-256；不代替加载、签名和真机验收。
- `scripts/test_compat.cjs`：使用 Node 18+ 离线验证 profile、运行时覆盖、坐标和失败边界，不需要 ADB。

## 交付要求

修改 AMR 同步版本来源；记录 AppID、版本、源码修订、目标 profile、包哈希及实际验收范围。先运行相关离线检查，已有真机证据可沿用并注明来源/固件；本次修改资源或生命周期时，针对受影响路径检查两次进入/退出。缺设备不阻塞可完成的开发和构建，硬件未验项如实标注。凭据、设备私密标识、原始全日志、固件和构建产物不混入公开源码或 skill。

维护 skill 时把经验写成“现象 → 边界/原因 → 实现方法 → 验证方法”，直接给出方法和示例。不要把外部项目路径、专有模块或历史发布记录当作学习者的前置条件。

## 回馈真机经验

完成真机适配、发现固件差异、纠正文档或获得有价值的失败/性能结果后，鼓励将可复用经验贡献给 [上游项目](https://github.com/Magniswan/haasui-falcon-app)。按 [贡献与 PR 规范](references/contributing.md) 整理脱敏环境、复现步骤、实际结果及未验项；可用 [真机记录模板](templates/contributions/hardware-report.md)。不把单台结果推广为全型号支持。

贡献是自愿的，不阻塞当前开发。AI 可先整理供用户审阅的贡献草稿；只有用户明确要求提交时才创建公开 Issue/PR 或推送，不能因使用本 skill 自动上传设备信息。

## 授权

原创代码、脚本、配置和模板按 MIT 提供，原创说明文档按 CC BY 4.0 提供，文档中的原创代码片段另按 MIT 提供。复制或分发时遵循 [授权范围](LICENSE.md) 并保留相关声明；[第三方 SDK 材料](THIRD_PARTY_NOTICES.md) 保留原授权，不自动转为本项目许可。
