# 从零建立第一个应用

## 准备什么

先准备目标 Falcon SDK/示例、与 SDK 兼容的 `aiot-vue-cli` 和 QuickJS 编译器。已知型号可直接使用 [兼容套件](compatibility-kit.md) 开始离线开发；ADB 和可连接设备在安装、未知能力确认或硬件验收时再使用。纯 JS UI 不需要交叉编译器；只有自定义 native 才需目标工具链/sysroot。固件、SDK 和交叉依赖需要自行取得，本 skill 不包含完整构建环境。

为旧构建器选择经过验证的 Node 版本，并在项目 `.nvmrc` 或构建说明固定；Node 16/18 是旧工具链常见基线，不代表所有构建器都只能用这两个版本。先执行 `node --version`、`npm --version` 和构建器帮助，记录环境，不自动选择系统里第一套工具链。

## 建立项目

创建自己的项目目录，将 `templates/package.json`、`templates/src/`、`templates/api-mock/` 复制进去。首个页面不使用自定义 native；`templates/jsapi/`、`templates/ui/` 和 storage 示例按需复制。

```text
my-app/
  package.json
  package-lock.json
  src/app.js
  src/app.json
  src/base-page.js
  src/pages/index/index.js
  src/pages/index/index.vue
  src/styles/
  api-mock/
  profiles/
```

1. 将 `name`、AppID、版本改成自己的值。模板 AppID 是占位符，安装前确认未占用，不覆盖系统应用。
2. 根据 SDK 的安装方式安装/锁定构建器与运行时依赖；若提供本地工具包，使用其安装包，不猜测下载地址。首次安装生成 lockfile，以后使用 `npm ci`。
3. 在 `src/device-settings.js` 选择已知型号，例如 `model: 'X5'`，或填写明确的 profileId。App 已调用兼容解析器，页面也带旋转容器，无需先手填设计宽度。已有固件配置时传入 `configuration`，或接入自己的同步 `readConfiguration` adapter；运行时值优先。见 [具体接入示例](compatibility-kit.md)。
4. 检查 `app.json` 的 `index` 映射指向 `pages/index/index.js`；Page 继承 BasePage 并挂载 Vue 根组件。
5. 按构建器帮助运行构建。随附脚本约定 `npm run build:dev` 为调试、`npm run build:prod` 为 QuickJS 生产 AMR；CLI 参数仍须与实际工具版本核对。

单页模板设置 `single-js-bundle: true`，避免“实际单 bundle、元数据声明多 bundle”的不一致。增加页面后再选择一致的单/多 bundle 方案，不手删 hash chunk。

模板使用自带 LESS，不依赖 UI 组件库。某些构建器仍会寻找 `theme-default` 并输出警告；检查生成样式后按实际需要配置主题，不为消除提示引入整套组件。首次打包还应配置自己的图标及资源路径，图标缺失与页面能否显示分开检查。

## 第一次安装

先用纯 UI 页面，依次验证标题显示、按钮计数、页面退出和再次进入，再添加存储、输入法或网络。

```sh
adb devices -l
adb push <实际产物>.amr /tmp/my-app.amr
adb shell miniapp_cli install /tmp/my-app.amr
adb shell miniapp_cli start <自己的AppID> index
```

多设备在每条 adb 后加 `-s <serial>`。命令语法和临时目录由固件决定；有些帮助显示 `--index`，实际需要位置参数 `index`。成功标准是安装返回码、实际前台应用和可见页面一致，不只是进程存在。图标入口另验，不重启整机掩盖入口问题。

## 逐步扩展

先实现 `deviceProfile`、`storage`、`request`、`input` 等 service，把固件 API 和返回包装收口。页面消费稳定接口，不知道底层采用何种存储/输入法。

添加已覆盖能力时先复用兼容状态机、mock 和已有固件记录。新增或不确定的能力再做最小 probe：输入法确认/取消、专用 key 存储往返并恢复、固定公开 URL 请求。probe 用独立 AppID 或独立页面，避免修改用户数据、提交真实业务请求。native 状态查询成功只证明接口可调用，不证明摄像头、视频或声音可用。

随后按 [三端共建](multi-target-build.md) 组织目标配置；不要从第一天复制三套完整页面。模拟器用于 UI/mock，真机验证宿主 API、库加载、触控与媒体。
