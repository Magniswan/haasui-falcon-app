# AMR、安装器与更新

## 固定构建输入

固定源码修订、Node、打包器、QuickJS 编译器、SDK、sysroot 和依赖。UI/JSAPI/mock 的契约一致，生产构建不误带模拟器替身；未知裸 import 不能静默当成系统模块。删除旧产物后构建，失败不能继续显示上次 AMR 为成功结果。

单页与多页都核对实际 bundle 布局和运行时元数据。部分旧打包器单页始终合成 app bundle，却按 false 配置输出 `isSingleJsBundle:false`；应执行生成 loader 检查 `index` 能否解析，不能只看配置。多页的带 hash chunk 只要仍被引用就必须保留。

普通工具/网页启动器仍需明确它是本地 UI、浏览器入口或远端会话入口，不能把启动器当完整离线应用。页面声明、图标和启动路由是独立验收项。

## 审计最终包

AMR 虽通常使用 ZIP 容器，也不能用普通压缩器替代构建器：布局、manifest、QuickJS bytecode 和内容证书都影响安装。检查最终 AMR，而不是只看源码或 native 输出目录。

```sh
python scripts/inspect_amr.py path/to/app.amr --appid OWN_APPID --version 1.0.0
python scripts/inspect_amr.py path/to/native-app.amr --arch aarch64
```

脚本检查 ZIP 路径/重复项、根 manifest、`cert` 中的 size/MD5、未认证文件、文件 CRC、ELF class/machine，并输出整包 SHA-256。默认适用于 `cert: {"path": {"size": N, "md5": "..."}}` 的 Falcon 包；其他格式需要匹配其 schema，不能跳过错误称为通过。它不执行 bytecode、验证更新签名或检查全部动态库符号。

额外核对：

- AppID、版本、规范启动页、图标与实际 target 一致。
- page/chunk/import 闭包完整，无临时诊断页或误装 mock。
- native 与指定构建输出哈希一致，所有 ELF 的 ABI/DT_NEEDED/符号版本正确。
- 每个静态 JS 导出存在，native 内嵌 AppID/更新 origin 与目标一致。
- runtime/字典/CA/公钥等内嵌资源匹配本次构建，不重用过期 native。
- 依赖所需许可/来源材料随包保留，测试设备身份与凭据不入包。

MD5 内容证书检查包内容一致性，不是发布者身份认证；整包 SHA-256 便于传输核对，也不能取代签名信任链。

## 安装后的实际状态

校验传输哈希、安装返回码、manifest 版本和前台页面。安装器可能保留 slot，动态库可能展平、改名或修改 SONAME；不能只看路径反推源包布局。若整体哈希被固件改写，结合加载日志与 `.text/.rodata` 对照，不直接认定包损坏。

必须显式指定入口，例如 `miniapp_cli start <appid> index`，命令以固件实际行为为准；安装、命令启动和桌面图标启动分别测。覆盖安装后旧 native 可能仍驻留进程，记录当前 PID/映射，不把“安装版本变了”直接当新代码已加载。优先按固件正常应用退出/重开，不随机重启整机。

## 独立安装器

安装器使用自己的 AppID、版本和 native，但明确指向目标主 AppID。主程序能下载不证明安装器已携带同一修复；共享下载 core 后也要分别重编译、审计和验收。

按阶段报告 fetching、verifying、installing、starting、done/error，显示进度/可恢复失败，重复点击不创建并发安装。验证首次下载→验签→安装→启动主程序，以及已最新再次进入、下载中断、坏签名、错误 target、安装失败和重试。

## 下载安全与可靠性

区分 DNS、TCP、MSS/MTU、TLS、CA、HTTP、签名、落盘、安装和启动。应用私有 CA bundle 可以兼容空的只读系统 trust store；不要关闭 TLS 或修改系统 CA。检查下载大小与完整哈希，只有已验证完整包可激活；部分下载不能当正常文件安装。

恢复下载时核对 Range 响应、对象身份与偏移，服务器返回 200 时按协议重新开始，不能拼接重复数据。目标/版本/长度/哈希/签名信息绑定同一发布对象，更新元数据变化不能混用前后两次资源。

候选包可能被启动更新器替换为线上签名版本，包括较低版本；测试前确认策略和实际版本，不为方便测试关闭验签。使用独立诊断 AppID、离线 probe 或明确隔离的测试通道，诊断包不能冒充正式包分发。

发布后分别验证完整下载、Range、签名和目标元数据，再单独记录实际安装与机型验收。发布成功不等于视频、触控或声音通过。
