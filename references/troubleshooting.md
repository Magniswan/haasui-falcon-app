# 按故障边界排查

## 启动黑屏

按顺序查：实际 AppID/版本/入口 → manifest/bundle/page/chunk → native 加载/导出/ABI → profile/显示后端 → Vue 业务。先收故障时间窗与 PID，不直接重启。

用最小纯 UI 页面切断业务依赖；纯 UI 能显示而加 native 黑屏，优先查模块解析和 loader。省略 page 可能只有进程无页面；命令启动成功也不代表图标入口正确。单 bundle 元数据不一致是问题，但不能没有加载日志就断定它是黑屏根因。

检查最终 AMR，并确认本地候选未被自动更新替换。所有静态导出在页面运行前都需要解析，函数内 try/catch 不会挽救缺模块。错误码先定位产生条件，别把“白名单不匹配”和“GPU 已初始化但失败”混为一谈。

## 输入法返回卡住或崩溃

检查 signal 内同步 close、close 同步重发 completion、旧 UUID、同步 completion 早于 start 返回、业务网络 await 前未关闭 IME。按 [输入法状态机](falcon-runtime.md#系统输入法) 改 adapter，而不是页面加多个延时猜时序。

system-only host 也实现 BasePage 的完整调用接口，防止返回页面因缺方法崩溃。测试确认、取消、重开、重复、替换、销毁和 close 抛错；用真实 BasePage+adapter 组合，避免 mock 比真机多方法。

分别确认 native 输入送达、业务 handler settled、服务端导航和媒体恢复；缺 HTTP 请求不证明 native socket 没提交，提交 settled 也不证明网页显示完成。

## 画面正常但点击偏移

先用离线点击标记校验 Falcon 本地坐标。若原始坐标正确，查视频矩形与触控 viewport 是否一致，包括工具栏/侧栏预留、旋转、offset、缩放；不要先改触摸驱动。

曾有输入按 912×266 归一化而视频拉伸到 960×266 的情况：修视频 surface 映射，不能给所有触控加 20~50 像素补偿。原生竖屏转横屏时区分 page 和 screen 字段，避免双旋转。

## 只有 UI、没有视频

分别查网络连通、数据到达、关键帧、解码帧、sink 提交和实际呈现。hardware-ready 只说明资源准备；截图可能不含视频 plane。检查 DRM 占用/层级、Wayland 子表面矩形、hole、RGB565 合成及停止后残留资源。

使用目标可解的本地短样本隔离网络；本地能播放但云流不行再查协议/重组/加密/队列，不能因为 sink 初始化成功就查服务器。

## 重连、掉线或回到桌面

时间对齐客户端连接 generation、PID/退出码、心跳、网络阶段和远端关闭原因。主动退出、睡眠保留、重连超时、容量不足和 native 崩溃各有状态。guardian 恢复只说明已恢复，不独立证明退出原因。

预期 stop 不重连；旧任务不能在新会话后补发 connected/error。有限退避，鉴权和版本错误停止重试，瞬时网络故障保留可恢复状态。不要用不断创建新 native 进程修复原进程未回收。

## 下载或安装失败

按 DNS/TCP/TLS/HTTP/签名/写入/安装/启动分层，检查 CA、服务器时间、长度/哈希、AppID 和错误码。TLS 问题不要一律归因 CA，TCP/MSS 导致握手卡住也可能表现为 TLS 超时。主程序和安装器分别验；细节见 [打包与更新](packaging-updates.md)。

## 诊断工具影响结果

优先有界日志/轻量状态。某些固件 dumpMemory 会挂起或触发 Falcon 重启，不能循环堆转储后把重启归咎业务。截图异常先查像素格式、stride 和双 buffer，再判断物理屏问题。

ADB 断开后保留待验、继续离线工作。VM 固件采用只读镜像+独立 overlay，隔离生产网络，避免克隆身份注册；VM 只验证用户态，不证明硬件解码/GPU/触控/听音。
