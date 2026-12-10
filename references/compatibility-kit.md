# 已知机型配置与兼容代码

先复用，再补缺。随附的 profile 直接来自已保存的固件/实测观察，可用于选构建目标、开始页面布局和离线测试，不要求每个使用者重新做一遍 ADB 探测。有效运行时配置优先于历史记录；只有新增能力、参数冲突或真实故障才追加对应探测。

## 可直接使用的配置

数据文件：[known-profiles.js](../templates/src/compat/known-profiles.js)。包含机型别名、固件（未知保留 null）、ABI、观察日期、屏幕/布局、后端线索、兼容策略、实际证据与未验项。以下为 2026-10 至 2026-11 的历史观察，本次整理未重新连接真机。

| profileId | 固件/平台 | 应用逻辑尺寸 | 视频 / 页面旋转 | 已知处理 |
| --- | --- | --- | --- | --- |
| `rk-x6pro-4.3.5` | 4.3.5，AArch64/glibc | 960×266 | 270° / 0° | Wayland、显示偏移 `(0,107)`，视频与触控共享有效 viewport |
| `rk-p5-observed` | 固件号未知，AArch64/glibc 2.29 | 960×266 | 270° / 0° | 同区域偏移；旧 Wayland、decoder rotation 可选、隔离 receiver 依赖 |
| `rk-space-one-5.4.1` | 5.4.1，AArch64/glibc 2.36 | 1210×568 | 270° / 270° | 原生 568×1210，Falcon viewport 568，page/screen 坐标分开 |
| `rk-space-x-y07-observed` | 固件号未知，RK3562 Y07 | 1210×568 | 90° / 270° | screen.direction 180，video_direction 90；不能套 Space One 的视频旋转 |
| `cvi-x5-observed` | 固件号未知，ARMv7/glibc | 800×254 | 270° / 0° | 原始 screen 254×800；touch offset 113 不用作显示 offset |
| `cvi-s7p-observed` | 固件号未知，ARMv7/glibc | 1020×240 | 270° / 0° | 保存已观察的规范化 profile，不伪造原始 cfg；partial TouchList、低资源合成 |
| `rv1106-a6pro-pear-observed` | 固件号未知，ARMv7/uClibc 1.0.43 | 560×170 | 270° / 0° | RGB565、TinyALSA；显示 offset 未记录，布局可用，绝对媒体矩形待补 |
| `rv1106-a7-2-4.13.1` | 4.13.1，ARMv7/uClibc | 1020×240 | 270° / 0° | RGB565 双 buffer、带 SkBitmap 引用的 rotate ABI；offset 未记录 |

这里的“页面旋转 0°”表示不额外旋转页面树，不表示物理屏未旋转。应用显示区域不等于物理面板：例如 X6 Pro/P5 的面板为 480×960，但应用区域旋转后是 266×960。profile 不固化 DRM plane/CRTC，也不自动加载驱动或启用私有 ABI。

## 最快起步

复制 `templates/src/` 后，只改 `src/device-settings.js` 中的目标选择：

```js
export const DEVICE_SETTINGS = { model: 'X5' };
// 或：{ profileId: 'rk-space-one-5.4.1', firmware: '5.4.1' }
```

模板 App 已取得 profile 并调用 `setViewPort(profile.viewPortWidth)`；示例根页面使用 `pageStyles` 包裹内容，处理 Space One/Space X 的页面旋转。无需先连接设备、填写固定设计宽度或另找业务项目。

扩展到其他页面时，复用示例的 root/content 两层容器及样式。若只设置 viewport 而忘记容器旋转，原生竖屏设备仍可能只显示窄条。

## 单包支持运行时差异

将应用已能取得的 Falcon 配置传给解析器；文件读取和 JSAPI 由应用 adapter 提供，以下不是平台内置接口：

```js
import { resolveCompatibility } from './compat/device-profile.js';

const result = resolveCompatibility({
  model: 'X6P',
  firmware: '4.3.5',
  configuration: savedOrRuntimeFalconConfiguration,
  // 也可用同步 readConfiguration: () => myAdapter.readFalconConfig()
});
const { profile, source, warnings, known } = result;
```

规则：有效运行时配置 → 明确选择的 profile / 唯一匹配的已知型号 → 只在无布局来源时请求屏幕字段。配置读取接口缺失时可用 preset；配置已返回但参数非法时报告具体错误，不能静默掩盖为旧 preset。别名精确匹配，X5 不推导为 X5 Pro、S7P 不推导为 S7。

型号匹配但固件未知或不同，仍可先使用参考布局开发，同时返回 warning code；后端、ABI 和 quirks 只是历史线索，不自动授予 native 激活资格。构建所需 ABI 可先按记录准备并离线审计，只有改变相关底层能力时再补针对性验证。

## 直接复用的函数

[device-profile.js](../templates/src/compat/device-profile.js) 是纯 JS，不依赖 Node、文件系统或专有 JSAPI：

| 函数 | 用途 |
| --- | --- |
| `knownProfileCandidates({ model, platform })` | 找候选配置，返回副本供选择 |
| `resolveCompatibility(options)` | 合并配置来源，返回 profile/来源/警告/历史记录 |
| `profileFromFalconConfig({ screen })` | 解析宽高、方向、可选 video_direction/offset，生成横屏应用几何 |
| `pageStyles(profile)` | 原生视口和逻辑内容两层样式，0/90/270° 页面旋转 |
| `logicalScreenEvent(event, profile)` | 仅转换 screen 字段，保留已由 Falcon 转换的 page 字段，并防二次旋转 |
| `logicalRectToDisplay(rect, profile, rounding)` | 逻辑矩形到显示区域，处理视频方向、偏移和取整 |
| `logicalRectToSurface(rect, profile, rounding)` | 同一逻辑矩形到 Falcon surface，避免视频铺满后与触控错位 |

```js
const { profile } = resolveCompatibility({ model: 'X6P' });
const content = { x: 0, y: 0, width: 912, height: 266 }; // 示例业务预留了侧栏
logicalRectToDisplay(content, profile); // { x:107, y:48, width:266, height:912 }
logicalRectToSurface(content, profile); // { x:0, y:0, width:912, height:266 }
```

视频和触控应共同使用业务实际内容矩形，不把示例的 912 固定到其他尺寸。`rounding` 默认 nearest；UI 遮挡可用 outward。函数使用连续布局坐标；像素索引、输入归一化和色度对齐由各自调用层处理，不混用 width 与 width-1。

offset 未记录时 `displayRect` 为 null，UI 和 surface 映射仍可使用，只有调用绝对显示矩形时才要求补 offset。运行时硬件 plane、stride、buffer 和符号依然由相应后端读取，不为普通页面开发收集它们。

## 如何验证，而不反复要求用户接机

先运行 `node --test scripts/test_compat.cjs`，覆盖已知布局、运行时覆盖、缺字段、错误参数、页面/视频不同旋转、触控去重、四种方向和侧栏矩形。再做自己的页面/mock/构建测试；已有记录按固件与能力范围复用。

用户报告尺寸/坐标不同才补 screen 配置；更换 native 依赖才补 ELF/loader/符号证据；改 IME 才检查确认/取消/返回；改媒体后端才检查显示与音频。首次发布到新目标时安排最小硬件验收，未连接时继续离线工作并标明未验路径。不要让“尚未重新实测”变成无法提供代码或产物的理由。

未来 PR 可直接补充 profile、兼容函数及对应行为测试，并记清观察日期、固件与未验项，避免后来者重复采集同一批参数。
