# V0.0.6 · Windows 预览与启动诊断 PC-DIAG-01

## 本次可用构建 · preview46

- `V0.0.6@2fc817c8fc77459a476142616596288db79c98ad`；[微信CI46](https://github.com/X-system/ENE-Zhixuan-WeChat-MiniProgram/actions/runs/39923422958) 成功。17套检查通过，NAV43的20个文件原字节不变，微信上传ZIP1,657,210B。
- [电脑工程 Artifact 12487772686](https://github.com/X-system/ENE-Zhixuan-WeChat-MiniProgram/actions/runs/39923422958/artifacts/12487772686) 内含 `ENE-V006-PC-Preview.zip`（1,624,828B，SHA256 `dee1842990f75e3abf0a76da7a6b8174ddeec948cfe05cded06b8248ad51b111`）。114个运行文件与本次树blob一致，导出配置仅调整项目名；另有中文README。
- 二维码 Artifact `12487493771`；固定身份 `libfile_73a7607277108191b8aea013d23248ee` 第26版（46,563B，SHA256 `a2cc767bffe762e1101645bf7c143f1e34dfb75b9b50f2aa8aee2dc6783e9e66`）。原始图字节未改写；扩展名PNG而实际MIME为JPEG，内嵌时使用image/jpeg。
- Artifact保留7天；过期后从该运行提交重新生成。Windows本机结果尚未取得，不能把编译成功描述为启动故障已经修复。

## 已知现象与边界

用户反馈电脑版微信能正常打开其他小程序；手机微信能正常打开 ENE 预览45；电脑版 ENE 停在品牌图标与三个点的微信启动画面。截图复用 Library `libfile_1657414e3e348191b61de888bc7c30ea`。尚未取得电脑版微信版本、PC进程日志或确认入口实际启动的包身份，不能宣称已定位或修复 Windows 根因。

本轮用户要求能在电脑上预览，并同意继续准备。保持 V0.0.6 页面、样式、业务功能与 NAV43 原字节；不改 V0.0.5、KF、main、NAV-test01。

## 实际准备

- 项目配置使用已在 CI 验证的真实 AppID `wx0746535729cda551`，方便直接导入开发者工具。AppID 是公开标识，不含上传私钥。云端预览此前也一直使用真实 AppID，因此这项便利配置不被描述为 PC 白屏根因修复。
- `utils/startup-diagnostics.js` 标记当前启动：app:module / app:layout-ready / app:launch / app:launch-ready / app:show / home:load / home:show / home:layout-ready / home:ready / dock:ready 或 dock:error。App错误、未处理拒绝只保留净化后的短错误文本。
- 首屏阶段仅记录内存与控制台；6秒后才读取额外平台版本并写一次独立本地键 `ene-startup-diagnostics-v1`。最多40条；不读取/记录账号、手机号、心愿单、材料，不请求网络上传日志。
- 导出当前进程记录：`getApp().getStartupDiagnostics()`。原来的本机草稿、心愿单与偏好键均不删除或改写。
- 导航错误仅通过已有 `rendererror` 事件记录；组件、shader、图标、动效时序与页面样式不变。未盲目禁用 WebGL。
- `scripts/package-pc-preview.mjs` 从显式运行目录白名单生成 `ENE-V006-PC-Preview.zip`，含已配置项目与中文 README；不含Git记录、后台档案、CI环境、客户运行数据或上传密钥。CI 保存独立 `ENE-PC-preview-project-N` Artifact，7天保留。

## 电脑操作

1. 安装微信开发者工具稳定版，解压本次包，导入 `ENE-V006-PC-Preview` 文件夹（里面有project.config.json）。使用拥有此AppID开发权限的微信扫码登录。
2. 点“编译”，先在工具内模拟器查看新UI。
3. 电脑微信使用同一个微信账号登录；在工具“预览 → 自动预览”启用PC端并“编译并预览”。部分版本开关在“设置 → 通用设置”，以实际工具界面为准。
4. 观察这次新拉起的PC窗口，避免把“最近使用”中的旧开发版实例当成同包对照。
5. 若仍卡住，记录电脑版微信版本和首条错误。若打开对应PC会话的调试器，搜 `[ENE_STARTUP]` 并导出当前实例记录。模拟器Console不能冒充PC进程日志。

官方入口：
- https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html
- https://developers.weixin.qq.com/miniprogram/dev/devtools/pc-dev.html
- 腾讯官方类型说明保留自动预览入口/1101场景： https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.app.d.ts

## 判断方式

没有app:module：可能还未进入应用JS，继续查开发预览启动/包加载；有app阶段而无home阶段：查页面创建/注册错误；home已就绪但无dock:ready或出现dock:error：查Canvas/WebGL路径。日志只是缩小范围，不直接证明显卡故障或缓存故障。6秒检查点未执行也不能单独证明线程卡死，进程可能已被关闭。

本轮验证：功能回归、诊断异常注入、NAV20文件哈希、可导入项目包结构检查及微信CI预览；Windows真机启动仍需用户本机复测。
