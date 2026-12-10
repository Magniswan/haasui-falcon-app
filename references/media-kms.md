# 媒体、显示合成与音频

普通 UI 应用不需要本章后端。涉及视频或原生渲染时，先确认目标 profile，不能把所有词典笔视为 KMS 双 plane 设备。

## 先选后端

| 后端 | 方法与边界 |
| --- | --- |
| 直连 DRM/KMS | Falcon UI 与视频 overlay 分层；查询当前 plane/CRTC/格式/层级，避免抢资源 |
| Wayland | 复用 Falcon display/surface，建立兼容的子表面 presenter；受固件 Wayland/GStreamer ABI 约束 |
| CVI framebuffer | 软件解码和 UI 合成；处理 stride、旋转、alpha、可见范围与双缓冲 |
| Falcon RGB565 | 适配固件 draw/rotate ABI；保存并恢复 UI buffer，确认对象所有权 |

相同 RK SoC 不保证同后端。旧 GStreamer 可能没有 rotation 属性或较新的 Wayland helper；查询后选择兼容实现，不能直接调用未知符号。Wayland 上不要绕过 compositor 抢 DRM master。

## DRM 资源选择

枚举 card、driver、connector、encoder、CRTC 和 universal planes。按 CRTC 索引位检查 possible_crtcs，不能把 CRTC ID 当 bit 序号。查询格式、plane type、占用、zpos、alpha、blend、rotation 和 mode 范围。

视频需要 NV12 时只选支持该格式的空闲 overlay；RGB 应用 underlay 另选对应格式，二者不能互相套策略。若设计为视频在 UI 下方，要求层级明确低于 UI、alpha 不透明、rotation 与提交方式一致。多显示、未知顺序、同优先级歧义、超出 mode 的矩形应报错，不猜 plane 75 等历史编号。

查询不应改 mode/plane 属性；若业务确需修改，必须保存原值并设计恢复。每次新启动重新确认可用资源，已有 prepared 实例复用时不要把自己持有的 plane 视为冲突。

## 管线与解码

根据真实协议和容器选择 source/demux/parser/decoder/sink，先短样本再串完整业务。例如本地 MP4 可为 `filesrc ! qtdemux ! h264parse ! <decoder> ! <sink>`；元素、参数和值须用目标 `gst-inspect-1.0` 验证。

无 RTP depayloader 不等于 raw access-unit 路径不可用，反之亦然。区分收包、重组、关键帧、解码、提交和实际呈现，分别计数。先到 hardware-ready 不证明有画面；第一帧之后也要测暂停、重连和第二次进入。

长流水线用 generation、取消和有界队列，防止旧回调复活。错误区分网络、解码器、sink、资源占用和正常 EOS，保留有界脱敏日志，不记录 URL 凭据。

## 矩形与 UI

`hole` 的 logical 矩形、触控 viewport 与视频矩形通过同一契约映射。旋转、offset、侧栏扣除、独立宽高缩放和奇数色度对齐同时考虑；遮挡向外取整保护 UI 边缘。

hole 只在需要时互斥渲染；抽屉、弹层、半透明与前后台真机验证。软件 framebuffer 合成与独立硬件 overlay 不具相同透明能力，新增几何参数不等于新增 compositor。

软件合成缓存 UI 行或 alpha 摘要时，要包含当前视频映射同步状态；首次、实际 UI 改变、两个 buffer、pause/resume 和 fallback 都刷新。停止后恢复所有页面，不只恢复当前前台 buffer。

## 音频

区分系统路由、PulseAudio、ALSA/TinyALSA 和蓝牙。设备连接、sink 存在、PCM 计数推进、实际听见声音、听音质量是五种证据，不能互相替代。

音视频队列有界；暂停/静音时明确清旧 PCM，防止恢复或路由切换播放积压尾音。测试扬声器、静音、耳机切换、蓝牙断开、输入法返回、后台/休眠恢复。应用静音与系统音量边界明确，不能用全局改音量掩盖应用状态错误。

## 停止与验收

统一 stop：失效 generation → 停订阅/timer/输入 → 关闭流/音频 → 正常停止子进程 → 超时强杀 → wait/reap → 恢复 UI/释放 plane。重复调用与部分启动失败也必须安全。

分别记录本地解码、可见画面、四角触控、声音、网络恢复和两次退出重进；截屏可能只含 UI plane，不能据此判视频黑屏或正常。
