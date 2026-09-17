import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import qiniuPackage from "qiniu";

const qiniu = qiniuPackage;
const required = [
  "QINIU_ACCESS_KEY",
  "QINIU_SECRET_KEY",
  "QINIU_BUCKET",
  "QINIU_REGION",
  "QINIU_DOMAIN",
  "QINIU_SOURCE_PATH",
  "QINIU_OBJECT_KEY",
];

for (const name of required) {
  if (!process.env[name]) throw new Error(`缺少环境变量：${name}`);
}

const sourcePath = path.resolve(process.cwd(), process.env.QINIU_SOURCE_PATH);
const workspaceRoot = path.resolve(process.cwd()) + path.sep;
if (!sourcePath.startsWith(workspaceRoot)) {
  throw new Error("source_path 必须位于仓库内");
}
if (!fs.statSync(sourcePath).isFile()) {
  throw new Error("source_path 不是文件");
}

const objectKey = process.env.QINIU_OBJECT_KEY.replace(/^\/+/, "");
if (!objectKey || objectKey.includes("..")) {
  throw new Error("object_key 不合法");
}

const bytes = fs.readFileSync(sourcePath);
const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
const mac = new qiniu.auth.digest.Mac(
  process.env.QINIU_ACCESS_KEY,
  process.env.QINIU_SECRET_KEY,
);
const putPolicy = new qiniu.rs.PutPolicy({
  scope: `${process.env.QINIU_BUCKET}:${objectKey}`,
});
const uploadToken = putPolicy.uploadToken(mac);

const config = new qiniu.conf.Config();
const zones = {
  z0: qiniu.zone.Zone_z0,
  z1: qiniu.zone.Zone_z1,
  z2: qiniu.zone.Zone_z2,
  na0: qiniu.zone.Zone_na0,
  as0: qiniu.zone.Zone_as0,
};
config.zone = zones[process.env.QINIU_REGION];
if (!config.zone) throw new Error("不支持的七牛区域");

const formUploader = new qiniu.form_up.FormUploader(config);
const putExtra = new qiniu.form_up.PutExtra();

await new Promise((resolve, reject) => {
  formUploader.putFile(
    uploadToken,
    objectKey,
    sourcePath,
    putExtra,
    (error, body, info) => {
      if (error) return reject(error);
      if (info.statusCode < 200 || info.statusCode >= 300) {
        return reject(new Error(`七牛上传失败：HTTP ${info.statusCode}`));
      }
      resolve(body);
    },
  );
});

const bucketManager = new qiniu.rs.BucketManager(mac, config);
const stat = await new Promise((resolve, reject) => {
  bucketManager.stat(process.env.QINIU_BUCKET, objectKey, (error, body, info) => {
    if (error) return reject(error);
    if (info.statusCode !== 200) {
      return reject(new Error(`七牛文件校验失败：HTTP ${info.statusCode}`));
    }
    resolve(body);
  });
});
if (Number(stat.fsize) !== bytes.length) {
  throw new Error(`远端大小不一致：本地 ${bytes.length}，远端 ${stat.fsize}`);
}

const hasScheme = /^https?:\/\//.test(process.env.QINIU_DOMAIN);
const isTemporaryQiniuDomain = /\.clouddn\.com$/i.test(process.env.QINIU_DOMAIN);
const domain = hasScheme
  ? process.env.QINIU_DOMAIN
  : `${isTemporaryQiniuDomain ? "http" : "https"}://${process.env.QINIU_DOMAIN}`;
if (domain.startsWith("http://") && !isTemporaryQiniuDomain) {
  throw new Error("正式资源域名必须使用 HTTPS");
}
const deadline = Math.floor(Date.now() / 1000) + 600;
const privateUrl = bucketManager.privateDownloadUrl(domain, objectKey, deadline);
const response = await fetch(privateUrl);
if (!response.ok) {
  throw new Error(`私有链接下载失败：HTTP ${response.status}`);
}
const downloaded = Buffer.from(await response.arrayBuffer());
const downloadedSha256 = crypto
  .createHash("sha256")
  .update(downloaded)
  .digest("hex");
if (downloadedSha256 !== sha256) {
  throw new Error("私有链接回读内容与上传文件不一致");
}

console.log(`Qiniu verification passed: key=${objectKey}, bytes=${bytes.length}, sha256=${sha256}, transport=${domain.startsWith("https://") ? "https" : "http-test-only"}`);
