import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const ci = require('miniprogram-ci');
const required = name => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`缺少 ${name}`);
  return value;
};
// This workflow can ONLY preview the standalone experiment. No upload/release mode.
const projectPath = path.resolve('experiments/liquid-glass-miniprogram');
if (process.env.GITHUB_REF && process.env.GITHUB_REF !== 'refs/heads/lab/liquid-glass-nav') {
  throw new Error('液态实验仅允许在 lab/liquid-glass-nav 运行');
}
const outputDir = required('WECHAT_CI_OUTPUT_DIR');
const privateKeyPath = required('WECHAT_CI_KEY_PATH');
if (!fs.existsSync(privateKeyPath) || !fs.statSync(privateKeyPath).size) throw new Error('微信私钥文件为空');
const kfRobot = Number(process.env.WECHAT_KF_ROBOT || '1');
if (!Number.isInteger(kfRobot) || kfRobot < 1 || kfRobot > 30) throw new Error('KF CI robot 配置非法');
const robot = kfRobot === 30 ? 29 : 30;
const config = JSON.parse(fs.readFileSync(path.join(projectPath, 'project.config.json'), 'utf8'));
if (config.setting.minified !== false) throw new Error('实验项目不得意外开启混合压缩');
const project = new ci.Project({
  appid: required('WECHAT_APPID'), type: 'miniProgram', projectPath, privateKeyPath,
  ignores: ['THIRD_PARTY_NOTICES.md']
});
fs.mkdirSync(outputDir, {recursive: true});
const qr = path.join(outputDir, 'preview.png');
const result = await ci.preview({
  project, robot, desc: `ENE玻璃独立小样 ${String(process.env.GITHUB_SHA || 'local').slice(0, 7)}`,
  setting: {es6: true, es7: true, minify: false, minifyJS: false, minifyWXML: false,
    minifyWXSS: false, codeProtect: false, autoPrefixWXSS: true},
  qrcodeFormat: 'image', qrcodeOutputDest: qr,
  pagePath: 'pages/glass-lab/index'
});
if (!fs.existsSync(qr) || !fs.statSync(qr).size) throw new Error('没有生成新的实验预览二维码');
fs.writeFileSync(path.join(outputDir, 'preview-metadata.json'), JSON.stringify({
  branch: 'lab/liquid-glass-nav', commit: process.env.GITHUB_SHA || null,
  projectPath: 'experiments/liquid-glass-miniprogram', robot, type: 'preview-only',
  createdAt: new Date().toISOString(), subPackageInfo: result?.subPackageInfo || null
}, null, 2));
console.log(`LAB 预览成功，robot=${robot}；KF robot=${kfRobot} 未使用；没有 upload 或 release。`);
