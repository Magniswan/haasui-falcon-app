# Falcon UI、系统 API 与生命周期

## App / Page / Vue

App 先取得设备逻辑 viewport 再渲染，调用 `setViewPort` 并注册 BasePage。`app.json` 显式声明页面脚本；Page 继承 BasePage 并挂载 Vue 根组件。完整最小代码见 `templates/src/`。

BasePage 统一跟踪订阅 token、timeout、interval，`onUnload` 的 finally 释放。根 Vue 的 `methods.onShow/onHide/onUnload` 由 BasePage 转发，不能假定 `$page.on('show')` 是平台事件。子组件由根页面传递状态，on/off 成对。

系统输入法打开可能触发 hide，不能按普通离开销毁输入会话。真实页面退出、后台音频和休眠各用明确状态处理，不凭一次 hide 猜业务意图。

## 受限 UI

- 文字放 `<text>`，滚动用有明确宽高/方向的 `<scroller>`，图片同时设 src/宽/高。
- 只用当前构建器支持的 CSS 子集，显式 flex-direction；不要假设浏览器的继承、复杂选择器、定位或动画能力。
- 状态使用完整 class/activeClass，固定控件几何不随 active 状态跳动；单角圆角用独立属性。
- 长列表分批渲染但不截断存储数据；低资源设备减少深度响应对象、频繁文本更新与大面积重绘。
- 模拟器覆盖布局与 mock，不能证明系统输入法、native、DRM、触控和实际网络行为。

## 系统输入法

按固件 API 确认是否提供 `global` 模块及 `Global` 类。常见路径为 `startTextEdit(JSON.stringify(config))` 返回 UUID，`textEditFinished` 发 `(uuid,json)`；不要将这组签名当成所有固件保证。

统一 adapter 维护 singleton、handler、活动 UUID、generation、待完成 timer：

1. 注册原始 handler，打开前关闭旧会话；start 期间可能同步回调，排队等 UUID 返回。
2. completion 先记录结果并去重，将后续处理推迟到 native signal 栈返回后的 timer。
3. timer 验证 UUID/generation，先清本地 native UUID，再 close；close 可能同步发另一次 completion。
4. 关闭系统 IME 后才派发业务结果，不能等待网络提交后才关闭；close 失败仍保留确认文本。
5. 仅 `editConfirmed === true` 写回，兼容字符串与 `{value,text}`。取消保留原值；替换/卸载取消待处理 timer 并解绑。

常见配置为 text、placeholder、maxlength、inputType、autofocus、multiLinesEditVisible、enterButtonText；逐固件验证可选字段和枚举。textarea 的 softInputEnable 也独立验证，focus 不等于键盘已经弹出。不要业务侧触发内部 `requestIMAppShow`。

自绘键盘与系统 IME 时序不同：自绘 overlay 保留至业务确认/显式 close，避免完成按钮的触摸穿透底层页面。system-only 实现也提供页面调用的生命周期接口，例如剪贴板同步方法可 no-op，不能缺方法。

## 存储契约

接口可能是 `$falcon.jsapi.storage.getStorage/setStorage`、`getItem/setItem` 或独立 native 模块。核对调用签名：同名方法可能接收 `{key,data}`、`{key,value}` 或位置参数。

```js
function normalizeStoredValue(result) {
  if (typeof result === 'string') return result;
  if (result && typeof result.data === 'string') return result.data;
  if (result && typeof result.value === 'string') return result.value;
  return '';
}
```

选择后端时验证成对读写能力。区分接口缺失、调用失败、空值和损坏数据，不把所有异常当成“没有值”；读取失败后写空数据可能覆盖用户内容。系统/native 后端切换需明确迁移策略，不能假定不同路径共享数据。

用 `{version,...}` schema，处理旧版本、损坏 JSON 与边界值；高频写串行化，避免完成顺序反转。验证写入返回内容而不只看 Promise resolved。native 文件持久化用应用私有目录、临时文件+原子替换，处理 ENOSPC/权限，不能把半写文件当成功。

静态 `import { Store } from 'myplugin'` 会在业务能力检查前解析。若模块或导出缺失，函数内 try/fallback 不会挽救启动；要么所有目标提供导出，要么构建时移除该 import。

## 网络契约

统一解包 `{statusCode,data}`、`{status,body}`、`{error,result}`；body 可能为字符串、ArrayBuffer 或对象。分别报告 transport、timeout、HTTP 和业务错误，不将 HTTP 200 等同业务成功。

先验证 header、POST body、二进制和 TLS 能力。query fallback 仅限协议允许的非敏感参数；认证 token、配对码和一次性票据不进入普通 URL/日志。取消请求时失效 generation，过期回包不能更新新页面。

重试按错误分类且有上限，鉴权失败不无限重连。外部服务异常显示可恢复状态，不能循环重开页面。必要的能力缺失明确告知，不静默伪造成功。

## 长异步与回收

```js
const generation = ++this.generation;
const result = await operation();
if (generation !== this.generation || !this.pageActive) return;
apply(result);
```

stop 先增加 generation，再清 timer/订阅/队列，最后关闭 native/网络/进程并等待回收；保存 pendingStop 防止 start 与旧 stop 交错。预期停止不触发重连。对网络监听与资源使用同一所有者，避免 Vue 销毁后 native 继续派发。

至少两次进入/退出比较进程、订阅和内存增量；首轮增长可能是模块加载。身份/鉴权、持久化、重连与取消等行为需要失败路径测试，不只检查页面源码含某个方法名。
