// R92 preview refresh requested by user at 2026-11-06T16:22:46.340Z; application code unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {checkRuntimeImages} from './check-runtime-images.mjs';

const require = createRequire(import.meta.url);
const ci = require('miniprogram-ci');
const scriptStartedAt=Date.now();
checkRuntimeImages();

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`缺少环境变量 ${name}`);
  return value;
}

const appid = required('WECHAT_APPID');
const privateKeyPath = required('WECHAT_CI_KEY_PATH');
const mode = process.env.WECHAT_CI_MODE?.trim() || 'preview';
const robot = Number.parseInt(process.env.WECHAT_CI_ROBOT || '1', 10);
const description = (process.env.WECHAT_CI_DESCRIPTION || 'ENE 智选自动构建').slice(0, 45);
const outputDir = required('WECHAT_CI_OUTPUT_DIR');

if (!Number.isInteger(robot) || robot < 1 || robot > 30) {
  throw new Error('WECHAT_CI_ROBOT 必须是 1 到 30 的整数');
}
if (!fs.existsSync(privateKeyPath) || fs.statSync(privateKeyPath).size === 0) {
  throw new Error('微信代码上传私钥文件不存在或为空');
}

fs.mkdirSync(outputDir, { recursive: true });

const project = new ci.Project({
  appid,
  type: 'miniProgram',
  projectPath: process.cwd(),
  privateKeyPath,
  ignores: [
    'node_modules/**/*',
    '.git/**/*',
    '.github/**/*',
    'scripts/**/*',
    'cloud-assets/**/*',
    'project-memory/**/*',
    'AGENTS.md',
    'MIGRATION_SPEC.md',
    'PROJECT_STATE.md',
    'README.md',
    'VERSION_HISTORY.md',
    'VERSION_METADATA.md'
  ]
});

const projectConfigPath = path.join(process.cwd(), 'project.config.json');
const projectConfig = JSON.parse(fs.readFileSync(projectConfigPath, 'utf8'));
const projectSetting = projectConfig.setting || {};
const shouldMinify = projectSetting.minified === true;

// 云端预览必须与微信开发者工具的项目配置一致。
// 强制压缩 WXML/WXSS 会让云预览和本地预览产生不一致，尤其容易影响动态类名与复杂布局。
const setting = {
  es6: projectSetting.es6 !== false,
  es7: projectSetting.es7 !== false,
  minify: shouldMinify,
  minifyJS: shouldMinify,
  minifyWXML: shouldMinify,
  minifyWXSS: shouldMinify,
  codeProtect: false,
  autoPrefixWXSS: projectSetting.postcss !== false
};

console.log(`微信 CI 编译设置：minify=${shouldMinify}, postcss=${setting.autoPrefixWXSS}`);

if (mode === 'preview') {
  const qrcodeOutputDest = path.join(outputDir, 'preview.png');
  console.log('微信预览上传通道：standard (useCOS=false)');
  const previewStartedAt=Date.now();
  const result=await ci.preview({
    project,
    desc: description,
    setting,
    robot,
    // Standard preview transport avoids the observed 400s COS upload restart.
    useCOS: false,
    qrcodeFormat: 'image',
    qrcodeOutputDest
  });
  if (!fs.existsSync(qrcodeOutputDest) || fs.statSync(qrcodeOutputDest).size === 0) {
    throw new Error('微信 CI 未生成预览二维码');
  }
  const createdAt=new Date().toISOString();
  fs.writeFileSync(path.join(outputDir,'preview-meta.json'),JSON.stringify({createdAt,validityMinutes:20,expiresAt:new Date(Date.parse(createdAt)+1200000).toISOString(),sourceCommit:process.env.GITHUB_SHA||null},null,2)+'\n');
  const metrics={createdAt,mode:'preview',transport:'standard',sdk:'2.1.31',previewElapsedMs:Date.now()-previewStartedAt,scriptElapsedMs:Date.now()-scriptStartedAt,subPackageInfo:(Array.isArray(result?.subPackageInfo)?result.subPackageInfo:[]).filter(x=>/^(__FULL__|__APP__|cad-ea-[0-6])$/.test(x.name)).map(x=>({name:x.name,bytes:Number(x.size)||0}))};
  fs.writeFileSync(path.join(outputDir,'build-metrics.json'),JSON.stringify(metrics,null,2)+'\n');
  console.log('[ENE_CI_TIMING] '+JSON.stringify(metrics));
  console.log(`微信预览生成成功：robot=${robot}, qrcode=preview.png`);
} else if (mode === 'upload') {
  const version = required('WECHAT_CI_VERSION');
  await ci.upload({
    project,
    version,
    desc: description,
    setting,
    robot
  });
  console.log(`微信代码上传成功：version=${version}, robot=${robot}`);
} else {
  throw new Error(`不支持的 WECHAT_CI_MODE：${mode}`);
}
