import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const output = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Provide an output directory outside the project');
const root = process.cwd();
if (output === root || output.startsWith(root + path.sep)) throw new Error('Output must be outside the project');
const name = 'ENE-V006-PC-Preview';
const target = path.join(output, name);
fs.mkdirSync(target, { recursive: true });
// Explicit runtime allowlist: excludes CI private keys, checkout metadata and customer storage.
const cadRoots=(JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8')).subPackages||[]).map(s=>s.root);
if(cadRoots.some(r=>!/^cad-ea-[0-9]+$/.test(r)))throw Error('Unexpected runtime subpackage');
for (const entry of [...cadRoots,'app.js','app.json','app.wxss','sitemap.json','project.config.json','pages','components','utils','styles','assets']) {
  fs.cpSync(path.join(root,entry),path.join(target,entry),{ recursive: true });
}
const config = JSON.parse(fs.readFileSync(path.join(target,'project.config.json'),'utf8'));
if (!/^wx[0-9a-f]{16}$/i.test(config.appid)) throw new Error('A real AppID is required for PC preview');
config.projectname = 'ENE-V006-PC-Preview';
fs.writeFileSync(path.join(target,'project.config.json'),JSON.stringify(config,null,2)+'\n');
const diagnosticBuild = fs.readFileSync(path.join(root,'utils/startup-diagnostics.js'),'utf8').match(/const BUILD = '([^']+)'/)?.[1] || 'unknown';
const guide = `ENE 智选 V0.0.6 · 可选电脑源码包（${diagnosticBuild}）

日常测试仍使用云端编译生成的微信预览二维码，无需下载、编译或上传本包。
以下导入方式仅为可选调试工具，不是扫码测试的前置条件。

一、先在电脑上查看界面
1. 安装微信开发者工具稳定版：
   https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html
2. 解压本包，在开发者工具选择“导入项目”。
3. 项目目录选择本文件所在的 ENE-V006-PC-Preview 文件夹。
   AppID 已配置为 ${config.appid}，请使用有该小程序开发权限的微信扫码登录。
4. 导入后点“编译”。此时先在开发者工具的模拟器中查看页面。

二、在电脑版微信中实际运行
1. 电脑版微信与开发者工具登录同一个开发者微信账号。
2. 在开发者工具“预览”中找“自动预览 / PC端预览”，启用 PC 端自动预览，点击“编译并预览”。
   部分工具版本把开关放在“设置 → 通用设置”。入口名称以实际安装版本为准。
3. 观察是否新拉起 ENE 窗口，不使用电脑“最近使用”里的旧开发版作为本次对照。

三、如果仍停在 ENE 图标和三个点
请把开发者工具首条红色报错，以及电脑版微信版本号发回给我。
如果工具打开了对应 PC 会话的调试器，可在 Console 搜索 [ENE_STARTUP]；
控制台也可以执行 getApp().getStartupDiagnostics() 查看该运行实例的启动记录。
注意：普通模拟器控制台只反映模拟器，不等于电脑版微信进程；PC 卡住而模拟器正常也请说明。

诊断只记录程序/首页/导航启动阶段与环境版本；不记录手机号、心愿单或材料配置，
尝试通过微信原生实时日志服务上报，最多40个检查点；SDK调用成功不等于后台已经收到。
后台读取与真机到达验证仍待接通，不能据此声称扫码后助手已经看到日志。
页面、样式、业务数据与 NAV43 导航源码不因诊断改变。
本包没有代码上传私钥，不需要安装 Node.js，不需要启动本地服务器。
电脑版微信能否正常启动，仍须在你的电脑实际验证；云端编译成功不代表已经修复 PC 白屏。
`;
fs.writeFileSync(path.join(target,'README.txt'),guide);
const zip = path.join(output,name+'.zip');
if (fs.existsSync(zip)) fs.unlinkSync(zip);
execFileSync('zip',['-q','-r',zip,name],{cwd:output});
console.log(JSON.stringify({directory:target,zip,bytes:fs.statSync(zip).size,appid:config.appid}));
