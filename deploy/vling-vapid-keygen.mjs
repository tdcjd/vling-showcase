#!/usr/bin/env node
/**
 * V灵（Vling）零依赖 VAPID 密钥对生成工具（RFC 8292）。
 * 用法：node deploy/vling-vapid-keygen.mjs
 * 将输出的三行环境变量粘贴至 .env 后重启服务即可启用真实 Web Push。
 */
import { generateKeyPairSync } from 'node:crypto';

function toBase64Url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pubJwk = publicKey.export({ format: 'jwk' });
const privJwk = privateKey.export({ format: 'jwk' });
const rawPub = Buffer.concat([Buffer.from([0x04]), fromBase64Url(pubJwk.x), fromBase64Url(pubJwk.y)]);
const rawPriv = fromBase64Url(privJwk.d);

console.log('# 将以下配置加入 .env（切勿提交私钥到 Git）');
console.log(`VLING_VAPID_PUBLIC_KEY=${toBase64Url(rawPub)}`);
console.log(`VLING_VAPID_PRIVATE_KEY=${toBase64Url(rawPriv)}`);
console.log('VLING_VAPID_SUBJECT=mailto:your-email@example.com');
