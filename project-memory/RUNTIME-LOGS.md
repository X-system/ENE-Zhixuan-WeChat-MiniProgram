# 云端运行日志读取 · PC-DIAG-02

## 用户只需一次网页配置

小程序仍由既有CI编译，用户只扫预览二维码，不下载、编译或上传项目。客户端原生日志桥已在preview47实现；此流程补充服务端只读查询，不修改UI、NAV43或小程序运行包。

使用小程序已有的AppSecret，在本私有仓库 GitHub Settings → Secrets and variables → Actions → New repository secret 保存为 **`WECHAT_LOG_APPSECRET`**。值是对应 `wx0746535729cda551` 的AppSecret，不能用代码上传私钥、七牛AK/SK或登录密码代替。已有AppID复用 `WECHAT_APPID` 变量。不得把密钥发到聊天、提交源码或复制到前端；不要为此直接重置在用密钥。AppSecret可用于获取服务端访问凭据，并非只有日志权限，需由仓库所有者在Secret中受控配置。

## 云端实现

- 工作流 `.github/workflows/wechat-runtime-logs.yml`；查询器 `scripts/query-wechat-runtime-logs.mjs`，仅请求微信官方 `stable_token` 与 `userlog_search` 端点。
- 初始 `cloud-assets/diagnostics/query.json` 中 `enabled:false`。缺少凭据或未明确启用时不请求微信API；只生成配置状态报告。配置好后，Work更新本文件的启用状态和请求编号触发查询，或由用户手动执行此工作流。没有定时轮询或后台唤醒聊天。
- 使用 `force_refresh:false` 的稳定token请求，不强制刷新/作废其他服务的token；token只留进程内，不记录token、密钥、请求URL、原始响应或微信账户ID。
- 默认近15分钟、最多30分钟，按北京时间分日查询；固定筛选词 `ENE-PC-DIAG-02`，每个日期最多20批日志，总输出最多200条检查点。返回记录为0，不证明客户端没有执行。
- 严格识别本构建的JSON检查点，仅保留临时traceId、允许的启动阶段/版本/平台/净化短错误；平台附带的OpenID、页面查询和其他日志丢弃。私有Artifact `ENE-runtime-log-report-N-attempt` 只保留1天，不提交运行日志到源码。
- Work通过既有GitHub连接下载这个净化报告。只有报告实际包含本次手机检查点后，才能说“已收到”。再对照PC运行，而非把手机日志当PC日志。

## 验证边界

查询器的范围、时区、故障、脱敏和“无数据不确认为到达”等模拟检查已通过。实际微信API认证、账号接口权限、IP白名单、平台日志JSON形式、预览版及PC采集仍须联调。若有IP限制，应采用获授权的固定出口/受控服务；不默认关闭安全限制。

自动浏览器访问 `mp.weixin.qq.com` 已被安全策略拒绝，不再尝试受限网页或绕过。这里准备的是需要用户明确配置授权凭据的官方API读取；此前网页登录没有完成。初始查询默认关闭，不利用上传私钥假冒日志API授权。

小程序JS启动前的卡死、原生微信或GPU进程内部日志不能由这段应用代码完整取得。当前手机仅被用户报告“打开过”，没有确认实际服务器到达，也没有据此认定PC问题已修复。

参考：
- https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/operation/realtimelogSearch.html
- https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/mp-access-token/getStableAccessToken.html
- https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets

微信文档当前环境抓取失败，账号端实际接口响应仍是必须验证项。GitHub Secret网页操作已核对官方文档。
