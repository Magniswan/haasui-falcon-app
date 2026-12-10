# Native JSAPI 与 ABI

## 添加 native 前

高层系统 API 足够时优先使用；自定义 native 会引入工具链、libc 和生命周期成本。确认目标 ELF machine/class、endianness、libc、loader、GLIBC/GLIBCXX、SDK 与依赖版本，不能直接打包开发机或另一台设备的 `.so`。

纯 JS UI 不用复制 `templates/jsapi/`。需要时复制骨架，按目标 SDK 核对头和实现；示例 SDK 不代表所有固件 ABI。

## 模块契约

以下三名一致：

```text
libs/libjsapi_myplugin.so
registerCModuleLoader("myplugin", ...)
import { MyModule } from 'myplugin'
```

导出入口为 `extern "C" JQUICK_EXPORT void custom_init_jsapis()`。初始化时注册 loader，module_init 设置全部静态导出，再完成 export；完整骨架在 `templates/jsapi/src/JSAPI.cpp`。

同步 `SetProtoMethod` 使用 `JQFunctionInfo`，只做短操作；`SetProtoMethodPromise` 使用 `JQAsyncInfo`，参数可能已转 Bson，阻塞 I/O 放异步 handler。`JQPublishObject` 经 SDK publish marshal 事件，不能工作线程直接访问 JSContext。

对输入验证长度、枚举、范围、路径边界、URL scheme 和控制字符；C++ 异常变为稳定 JS error/postError。JS 回调对象与 native worker 的所有权明确，析构不能留下捕获裸 this 的后台任务。

## 工具链与链接

显式设置 `CROSS_C_COMPILER/CROSS_CXX_COMPILER` 或 `CROSS_TOOLCHAIN_PREFIX`，使用目标 sysroot。`templates/jsapi/CMakeLists.txt` 支持该选择；只添加实际需要的 curl/sqlite/GStreamer，库全部来自目标 SDK。

Falcon 宿主提供的未定义符号和缺少的第三方依赖不是同一回事。即使链接器允许未解析符号，仍需审计 `nm -D`、DT_NEEDED 并在设备加载验证；不能把链接成功当完成。

```sh
file libjsapi_myplugin.so
readelf -h libjsapi_myplugin.so
readelf -l libjsapi_myplugin.so
readelf -d libjsapi_myplugin.so
readelf --version-info libjsapi_myplugin.so
nm -D libjsapi_myplugin.so
```

每个依赖 ELF 也检查；主库架构正确不排除依赖混入宿主文件。GLIBC_2.xx 要求不能高于目标固件，CVI/glibc 和 RV1106/uClibc 使用不同构建目录与依赖缓存。

## 固件私有 ABI

优先公开接口。确需动态解析固件入口时匹配准确 mangled symbol、参数、对象布局和所有权；函数名类似不证明 ABI 一致。

例如 rotate 回调增加 `SkBitmap&` 后，该对象可能位于固件调用栈，返回即析构，不能异步保留指针。若已验证 copy constructor/destructor，可在 ABI 匹配条件下持有副本；缺符号、对象大小未知或新 ABI 未验证时明确拒绝激活，不能 memcpy 一个猜测长度。

进程内 presenter 与独立 receiver 不同：前者受 Falcon 已加载库约束，后者可携带隔离 runtime。私有 LD_LIBRARY_PATH 只用于子进程，不能污染 Falcon 全局环境。

## 包布局与生命周期

优先一份插件主库放 `libs/`；同 ABI/依赖且每种固件都验证可加载，才共用该二进制。只有打包器/固件需要时才用 profile 子目录；不要因 profile 名不同复制相同库。多个合法插件和依赖库可以共存，不能要求全 AMR 只有一个 `.so`。

提供 start、幂等 stop、status、state/error/exit。start 与 stop 竞争有明确策略；进程使用 argv 数组，正常终止、超时强杀、wait/reap，预期 stop 不重连。校验最终 AMR 的库与构建输出哈希，再做每个导出、错误参数、重复 start/stop 和两次退出重进。
