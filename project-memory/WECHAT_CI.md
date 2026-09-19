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

- 推送运行代码到 `KF` 时自动执行 `preview`。
- 自动安装已验证的固定版本 `miniprogram-ci@2.1.31`（Node.js 22）。
- 自动编译并生成预览二维码。
- 编译设置读取 `project.config.json`；不得绕过项目配置强制压缩 JS/WXML/WXSS。当前 `minified:false`，用于保持云预览与开发者工具一致。
- 二维码作为 GitHub Actions Artifact 保存，单个产物最长保留7天；每次新预览成功后按唯一Artifact ID删除旧二维码，只保留最新一个。同一run重新执行、名称重复时也不会残留旧产物。
- `upload` 只允许从 Actions 手动触发，并且必须填写版本号；不会自动提交审核或发布。完整人工闸门见 `project-memory/RELEASE.md`。
- 纯版本号快照分支（如 `0.0.03`、`0.0.04`）与 `main` 不触发，也不会被自动修改。

## 微信平台前置条件

1. 微信公众平台已生成代码上传密钥。
2. GitHub Secret/Variables 名称和值正确。
3. 扫码账号已加入项目成员或体验成员。
4. 若微信启用代码上传 IP 白名单，GitHub 托管运行器的动态公网 IP 可能被拦截。测试阶段可关闭白名单；正式安全方案使用固定出口 IP 的自托管运行器。
5. 正式加载七牛资源仍需自定义 HTTPS 域名并加入微信合法域名。该事项不阻止纯本地资源版本生成预览二维码。

## 已验证基线

- 2026-09-19：Actions 运行 `35418167779` 全部步骤成功。
- 开发分支提交：`8159d8c57091fceecc5c3abe9f5d453645a343b5`。
- 首次成功产物：`ENE微信预览二维码-5`，Artifact ID `10576108745`。
- 2026-09-19 清理机制验证：运行 `35418934573` 成功生成 `ENE微信预览二维码-6`（Artifact ID `10576324678`），并删除此前所有 ENE 预览二维码产物；仓库不保存二维码文件。
- GitHub Actions 不能脱离正在执行的Work任务，主动向已经结束的ChatGPT会话推送消息。但每次Work完成小程序代码或运行素材修改后，必须继续等待CI，主动读取本次最新成功运行的Artifact、解压 `preview.png` 并直接显示在同一回复中，不等用户再次索取；新会话同样执行。用户单独要求“给我最新二维码”时也照此处理。
- 之前旧版 `miniprogram-ci@2.1.14` 因发布包/依赖兼容问题失败，禁止恢复该版本。

## 结果边界

运行器临时目录会在任务结束后销毁，私钥另有 `if: always()` 清理步骤。Actions 的运行记录/日志属于 GitHub 构建元数据，不进入源码仓库；二维码 Artifact 保持“仅最新一个”。

CI 成功只证明微信服务接受了构建/预览请求并生成二维码，不代表页面动效、布局、真机兼容性或用户体验已经验收。扫码后仍需在 iPhone、安卓和必要时 iPad 检查。

## 2026-09-19 编译一致性修复

用户反馈云预览内机型列表与按钮布局错乱。对比相邻二维码提交未发现任何业务页面或样式差异，但发现 CI 强制 `minify=true`，与项目配置 `minified:false` 冲突。提交 `42c78b423dfffe71fe019088b5c4bc7c521df2ae` 已改为从 `project.config.json` 读取设置。运行 `35421512620` 成功，日志确认 `minify=false, postcss=true`；上传包 1,774,046 字节，未超过 2MB，产物为 `ENE微信预览二维码-8`（Artifact `10577448731`）。不得恢复强制全量压缩，除非先完成全页面真机回归并由用户确认。
