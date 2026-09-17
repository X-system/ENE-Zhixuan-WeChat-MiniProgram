# 七牛 Kodo 素材流程

## 当前配置

- 空间：`ene-wxapp`
- 区域：华南-广东（SDK 区域码 `z2`）
- 访问权限：私有空间
- 当前测试域名：`tlhofy6m6.hn-bkt.clouddn.com`
- 该临时域名当前没有匹配的 HTTPS 证书，只允许用 HTTP 验证非敏感探针；正式小程序资源不可使用它。上线前必须改为备案的自定义 HTTPS CDN 域名。

## GitHub 配置

仓库 Actions Secrets：

- `QINIU_ACCESS_KEY`
- `QINIU_SECRET_KEY`

仓库 Actions Variables：

- `QINIU_BUCKET=ene-wxapp`
- `QINIU_REGION=z2`
- `QINIU_DOMAIN=tlhofy6m6.hn-bkt.clouddn.com`

任何密钥、签名链接和微信私钥都不得写入源码、素材台账、Issue、日志或聊天交接。

## 工作流

`.github/workflows/qiniu-sync.yml` 可手动运行，也会在七牛测试脚本或探针文件变化时运行。它执行：

1. 从当前开发提交读取待上传文件。
2. 使用仓库 Secret 生成上传凭证。
3. 上传到私有空间。
4. 通过七牛 API核对远端大小。
5. 生成10分钟私有下载链接并回读，比较 SHA-256；临时 clouddn.com 域名仅为测试探针使用 HTTP，正式域名强制 HTTPS。
6. 日志只输出对象路径、字节数与 SHA-256，不输出密钥或签名链接。

当前探针已验证通过（GitHub Actions 运行 35213193001）：

- 仓库文件：`cloud-assets/test/qiniu-probe.txt`
- 七牛对象：`ene/test/qiniu-probe.txt`

## 后续素材规则

- 原始高清包继续用稳定文件身份保存，七牛保存面向应用加载的衍生素材。
- 七牛对象名使用稳定英文路径，例如 `ene/runtime/machines/ea/overview-v1.jpg`。
- 素材索引记录对象键、SHA-256、用途、父素材、上传提交和验证状态；不记录临时签名URL。
- 私有下载签名只能由受控服务或 CI 生成，AK/SK 不能放在小程序前端。
- 小程序通过统一资源解析器取地址，首屏关键小图可保留本地；图片、视频、3D和PDF优先走七牛。
- 删除或覆盖七牛对象属于破坏性操作，必须明确核对目标；默认采用版本化新键。
- 工作分支仍为 `0.0.03开发`；用户明确确认后才推进 `0.0.03-定稿`。

## 已验证结果

- 运行：`35213193001`
- 对象：`ene/test/qiniu-probe.txt`
- 大小：125 字节
- SHA-256：`dc8e5b4b51408c3ff37f5173315733ea5a975af6318bbbdeacbf86d4c57d7c89`
- 上传、stat、私有签名下载、回读一致性：全部通过
- 传输：`http-test-only`；不可作为正式小程序运行域名
