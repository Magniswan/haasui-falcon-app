# RK / CVI / RV1106 三端共建

## 共享什么，隔离什么

共享页面、业务状态机、协议、存储 schema、错误码、取消机制与测试语义。隔离 AppID、ABI/libc、工具链/sysroot、native、依赖 runtime、显示 presenter、音频实现和重资源能力。营销型号进一步细分为运行时 profile，不为每款型号复制业务目录。

| 目标示例 | 常见 ABI | 后端候选 | 注意 |
| --- | --- | --- | --- |
| RK | AArch64 / glibc | MPP + DRM/KMS 或 Wayland 子表面 | 同为 RK 也有老 glibc、不同 compositor/decoder API |
| CVI | ARMv7 / glibc | 软件解码、framebuffer 合成 | 资源较少，触控/UI 与解码可能争同一核心 |
| RV1106 | ARMv7 / uClibc | 软件解码、Falcon RGB565、TinyALSA | 不可混用 CVI 的 glibc 库，固件显示私有 ABI 可能变化 |

上表是已经遇到的组合，不是 SoC 自动赋予的能力；具体 profile 仍要探测。

## 建议目录与数据流

```text
src/                       # 唯一业务源码
src/services/              # 稳定接口和能力适配
targets/rk.json             # appid、arch、libc、variant、features
targets/cvi.json
targets/rv1106.json
profiles/                   # 同平台内的固件/几何画像
native/out/<target>/        # 禁止两种 libc 共用一个 armv7 输出目录
.stage/<target>/            # 每次重新生成，不修改 src 来切目标
dist/<target>/<version>/    # AMR、哈希、构建回执
```

目标定义可采用以下**应用自定义 schema**；字段不是 Falcon 平台 API：

```json
{
  "target": "rv1106",
  "appid": "REPLACE_WITH_OWN_APPID",
  "arch": "armv7",
  "libc": "uclibc",
  "nativeVariant": "rv1106",
  "features": { "customKeyboard": false, "heavyAnimations": false }
}
```

从一份版本文件读取版本；目标构建器生成 package、AppID、JS 能力配置和需要的 native 编译配置。native 更新器若内嵌目标 AppID/更新地址，必须与生成的包一致，不能只改 JavaScript 配置。

## 构建流水线

1. 明确列出目标集合，例如 `rk,cvi,rv1106`；不要靠一个名字叫 build-all、实际只含两个目标的脚本判断完成。
2. 将版本、目标、源码修订、构建模式、工具链/SDK 版本和依赖哈希写入回执。
3. 验证目标 native ELF、libc、符号版本、导出和内嵌资源标识，再创建 staging；过期库应早失败，不能生成看似成功的 AMR。
4. 仅清理经绝对路径/父目录检查的目标 staging，复制共享源和目标资源，生成配置；不原地改 package/AppID 后忘记恢复。
5. 根据能力裁剪资源与静态导入。关闭自绘键盘必须移除它的 native import、实例化、字体/词库/剪贴板轮询，而不只是隐藏按钮。
6. 用同一锁定构建器打包，检查证书、page/chunk、native、runtime 和版本，按目标归档。
7. 对每个目标输出明确成功/失败；失败退出非零，不用上次产物充数。

## 统一接口比统一二进制更重要

页面只依赖稳定契约，例如 `input.open/close`、`media.start/stop/getStatus`、`storage.read/write`。不支持的能力返回明确错误或 `available:false`，不能伪造成功；同名 API 还要核对参数、返回包装、同步/异步语义。

轻量/system-only 实现仍实现页面生命周期会调用的方法，例如剪贴板同步可 no-op，但不能缺方法导致返回页面崩溃。测试真实 BasePage + host + adapter 的组合，单测 mock 拥有额外方法会漏掉此问题。

native 可用不同实现维持同一 JS 契约。不同 ABI 分包；同 ABI 只有在 loader、依赖、符号和每种固件实测均兼容后才共用 `.so`。不要为了统一包名复制同一库到多个假 profile 目录，也不要为了少构建而混放两种 libc。

## 防串包与防过期库

对最终 AMR 的主库计算哈希，与指定目标构建输出比较。检查所有依赖 ELF，不能只看主 `.so` 的 machine。内嵌 runtime/archive、字典、CA 和公钥分别核对来源与哈希；静态字符串搜索仅是早期检查，不能证明 JS 导出实际可调用。

目标独立缓存；缓存键包含源码、工具链、sysroot/依赖和编译选项，重用前验证哈希。不要让 RK presenter 意外加载子进程新 runtime 的 GLib/GStreamer，或让 ARMv7 缓存跨 glibc/uClibc 复用。并行构建也不能共享可写的打包临时目录。

## 共同版本，独立验收

同次应用变更可用统一版本号，分别记录每个目标的 AppID、大小、SHA-256、ABI 和能力。安装器独立 AppID/版本，清楚指向自己的主程序目标。

共同逻辑测一次全量行为，目标差异覆盖 capability 开关、schema、manifest、导出、ABI 拒绝路径和实际打包。硬件仍逐目标/固件验收：输入法、显示、触控、音频、前后台、断网与两次进入/退出。一个目标通过不代表另外两个通过；同目标一台通过也不是整型号承诺。
