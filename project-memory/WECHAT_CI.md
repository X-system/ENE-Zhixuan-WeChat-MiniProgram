# 微信小程序 CI/CD

## GitHub 配置

Repository Actions Secret：

- `WECHAT_CI_PRIVATE_KEY`：微信公众平台生成的代码上传私钥完整文本。

Repository Actions Variables：

- `WECHAT_APPID`：真实小程序 AppID。
- `WECHAT_CI_ROBOT=1`：微信 CI 机器人编号，可用 1–30。

私钥不得写入源码、日志、Issue、素材台账或聊天。工作流只在运行器临时目录写入私钥，并在成功或失败后清理。

## 工作流

文件：`.github/workflows/wechat-ci.yml`

- 推送运行代码到 `0.0.03开发` 时自动执行 `preview`。
- 自动安装已验证的固定版本 `miniprogram-ci@2.1.31`（Node.js 22）。
- 自动编译并生成预览二维码。
- 二维码作为 GitHub Actions Artifact 保存7天。
- `upload` 只允许从 Actions 手动触发，并且必须填写版本号；不会自动提交审核或发布。
- `0.0.03-定稿` 与 `main` 不触发，也不会被自动修改。

## 微信平台前置条件

1. 微信公众平台已生成代码上传密钥。
2. GitHub Secret/Variables 名称和值正确。
3. 扫码账号已加入项目成员或体验成员。
4. 若微信启用代码上传 IP 白名单，GitHub 托管运行器的动态公网 IP 可能被拦截。测试阶段可关闭白名单；正式安全方案使用固定出口 IP 的自托管运行器。
5. 正式加载七牛资源仍需自定义 HTTPS 域名并加入微信合法域名。该事项不阻止纯本地资源版本生成预览二维码。

## 已验证基线

- 2026-09-19：Actions 运行 `35418167779` 全部步骤成功。
- 开发分支提交：`8159d8c57091fceecc5c3abe9f5d453645a343b5`。
- 产物：`ENE微信预览二维码-5`，Artifact ID `10576108745`，保留至 2026-09-26。
- 之前旧版 `miniprogram-ci@2.1.14` 因发布包/依赖兼容问题失败，禁止恢复该版本。

## 结果边界

CI 成功只证明微信服务接受了构建/预览请求并生成二维码，不代表页面动效、布局、真机兼容性或用户体验已经验收。扫码后仍需在 iPhone、安卓和必要时 iPad 检查。
