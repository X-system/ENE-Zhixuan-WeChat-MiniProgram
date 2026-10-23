# V0.0.6 · 云端扫码与启动诊断 PC-DIAG-02

云端读取后续方案已准备，见 [RUNTIME-LOGS.md](RUNTIME-LOGS.md)。需要一次安全配置 `WECHAT_LOG_APPSECRET` 并验证接口认证/日志到达；目前默认查询关闭，尚未读到手机运行记录。

## 当前构建 · preview47

`390ebb99e0a36058fe8010503ebb8d8ee8c9ba0c`；CI `39928684317` 成功，17套检查通过。二维码Artifact `12489873846`，固定身份第27版，47,013B，SHA256 `acdce276dde63c734555ef39f577a2662efc711fc53a3c1e20f2e9a31a70c60d`。本版仅完成原生SDK上报桥与云端编译，日志后台到达及助手读取仍未验证；Windows问题未确认修复。用户无需本地下载/编译/上传。

## 当前用户要求与实现边界 · PC-DIAG-02

用户明确不接受本地下载、导入开发者工具、编译后再上传；希望只扫Work给出的二维码，打开即自动回传。后续仍使用既有云端CI预览，不要求用户执行下面保留的可选工具操作。

客户端已实现微信原生实时日志桥：当前启动阶段在内存/控制台记录后，通过0ms定时器尝试写入 `wx.getRealtimeLogManager()`；统一筛选词 `ENE-PC-DIAG-02`，每次启动临时traceId，最多40次单条SDK写入。每行小于平台5KB限制；不读取或上报心愿单、材料、客户、手机号、账号。日志API缺失、获取异常或写入异常均降级，不重试循环，不增加首屏前同步存储。6秒本地检查点继续保留。

**读取端尚未接通，后台到达未验证。** 自动浏览器访问 `https://mp.weixin.qq.com/` 被浏览器安全策略拒绝，未进入登录，不能换路径绕过这项限制。当前也没有可调用的已认证微信运行日志查询接口。客户端 `remote.state=ready/nativeWrites>0` 仅代表SDK接受调用，`delivery` 必须仍为 `unverified`，不能向用户说“扫码后我已收到完整日志”。

后续需要接通获授权、可访问的日志读取服务/官方接口，并先让已知正常的手机运行产生一条可查询记录，再查PC。预览版/电脑版的实际日志采集支持需验证。没有收到日志也可能是版本支持、网络、缓冲或读取配置问题；不能单凭缺日志认定代码未执行。若在应用JS执行前卡住，小程序无法自己上报。后台记录由正在工作的助手主动查询，不会自动唤醒聊天。

官方接口依据：
https://raw.githubusercontent.com/wechat-miniprogram/api-typings/master/types/wx/lib.wx.api.d.ts （getRealtimeLogManager、RealtimeLogManager.info/setFilterMsg/getCurrentState）。

## 上一版构建 · preview46（本地诊断基线）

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
- 首屏阶段仅记录内存与控制台；6秒后才读取额外平台版本并写一次独立本地键 `ene-startup-diagnostics-v1`。最多40条；不读取/记录账号、手机号、心愿单、材料，通过微信原生实时日志服务尝试上报；后台到达和助手读取尚未验证。
- 导出当前进程记录：`getApp().getStartupDiagnostics()`。原来的本机草稿、心愿单与偏好键均不删除或改写。
- 导航错误仅通过已有 `rendererror` 事件记录；组件、shader、图标、动效时序与页面样式不变。未盲目禁用 WebGL。
- `scripts/package-pc-preview.mjs` 从显式运行目录白名单生成 `ENE-V006-PC-Preview.zip`，含已配置项目与中文 README；不含Git记录、后台档案、CI环境、客户运行数据或上传密钥。CI 保存独立 `ENE-PC-preview-project-N` Artifact，7天保留。

## 可选开发者工具操作（用户无需执行）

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
