/**
 * Phase G：零依赖 Web Push 推送引擎（RFC 8292 VAPID ES256 + RFC 8291 aes128gcm）。
 * 仅依赖 Node.js 原生 node:crypto 与全局 fetch，无需引入第三方 npm 包。
 */
import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign,
} from 'node:crypto';

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface PushSubscriptionRecord {
  id?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string | null;
  createdAt?: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  characterId?: string;
  url?: string;
  tag?: string;
}

export interface WebPushDeliveryResult {
  ok: boolean;
  status: number;
  gone: boolean;
  error?: string;
}

function toBase64Url(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

/** 生成一组标准的 VAPID P-256 密钥对（65 字节未压缩公钥 + 32 字节私钥，Base64URL 编码）。 */
export function generateVapidKeys(): { publicKey: string; privateKey: string } {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pubJwk = publicKey.export({ format: 'jwk' });
  const privJwk = privateKey.export({ format: 'jwk' });
  if (!pubJwk.x || !pubJwk.y || !privJwk.d) {
    throw new Error('Failed to export P-256 JWK for VAPID');
  }
  const rawPub = Buffer.concat([Buffer.from([0x04]), fromBase64Url(pubJwk.x), fromBase64Url(pubJwk.y)]);
  const rawPriv = fromBase64Url(privJwk.d);
  return {
    publicKey: toBase64Url(rawPub),
    privateKey: toBase64Url(rawPriv),
  };
}

/** 从环境变量读取并校验 VAPID 配置；未配置时返回 null。 */
export function readVapidConfig(env: NodeJS.ProcessEnv = process.env): VapidConfig | null {
  const publicKey = env.VLING_VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VLING_VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  const pubBuf = fromBase64Url(publicKey);
  const privBuf = fromBase64Url(privateKey);
  if (pubBuf.length !== 65 || pubBuf[0] !== 0x04 || privBuf.length !== 32) {
    return null;
  }
  const subject = env.VLING_VAPID_SUBJECT?.trim() || 'mailto:vling@localhost';
  return { publicKey, privateKey, subject };
}

/** 构造 RFC 8292 VAPID Authorization 头（ES256 IEEE-P1363 签名）。 */
export function createVapidAuthHeader(
  endpoint: string,
  config: VapidConfig,
  ttlSeconds = 12 * 3600,
  nowSec = Math.floor(Date.now() / 1000),
): string {
  const url = new URL(endpoint);
  const aud = `${url.protocol}//${url.host}`;
  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = toBase64Url(Buffer.from(JSON.stringify({
    aud,
    exp: nowSec + Math.max(60, Math.min(86400, ttlSeconds)),
    sub: config.subject,
  })));
  const signingInput = `${header}.${claims}`;

  const pubBuf = fromBase64Url(config.publicKey);
  const x = toBase64Url(pubBuf.subarray(1, 33));
  const y = toBase64Url(pubBuf.subarray(33, 65));
  const keyObj = createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', x, y, d: config.privateKey },
    format: 'jwk',
  });
  const sig = sign('sha256', Buffer.from(signingInput), { key: keyObj, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${signingInput}.${toBase64Url(sig)}, k=${config.publicKey}`;
}

/** 按 RFC 8291 + RFC 8188 (aes128gcm) 加密推送负载。 */
export function encryptWebPushPayload(
  subscription: Pick<PushSubscriptionRecord, 'p256dh' | 'auth'>,
  payloadUtf8: string,
): Buffer {
  const uaPublic = fromBase64Url(subscription.p256dh);
  const authSecret = fromBase64Url(subscription.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid subscription p256dh key');
  }
  if (authSecret.length !== 16) {
    throw new Error('Invalid subscription auth secret');
  }

  const salt = randomBytes(16);
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', sharedSecret, authSecret, keyInfo, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12));

  const plaintext = Buffer.concat([Buffer.from(payloadUtf8, 'utf8'), Buffer.from([0x02])]);
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const header = Buffer.alloc(16 + 4 + 1 + 65);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, encrypted, authTag]);
}

/** 向单个订阅端点发送加密 Web Push 消息。 */
export async function sendWebPush(
  subscription: PushSubscriptionRecord,
  payload: WebPushPayload,
  config: VapidConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<WebPushDeliveryResult> {
  try {
    const body = encryptWebPushPayload(subscription, JSON.stringify(payload));
    const authHeader = createVapidAuthHeader(subscription.endpoint, config);
    const res = await fetchImpl(subscription.endpoint, {
      method: 'POST',
      headers: {
        TTL: '3600',
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(body.length),
        Authorization: authHeader,
        Urgency: 'normal',
      },
      body: new Uint8Array(body),
    });
    const gone = res.status === 404 || res.status === 410;
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      gone,
      error: res.ok ? undefined : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      gone: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** 向全部已订阅设备并行广播推送，自动回调清理失效（404/410）订阅。 */
export async function broadcastWebPush(
  subscriptions: PushSubscriptionRecord[],
  payload: WebPushPayload,
  config: VapidConfig,
  onGone?: (endpoint: string) => void,
  fetchImpl: typeof fetch = fetch,
): Promise<{ sent: number; failed: number; pruned: number }> {
  if (!subscriptions.length) return { sent: 0, failed: 0, pruned: 0 };
  let sent = 0;
  let failed = 0;
  let pruned = 0;
  const results = await Promise.all(
    subscriptions.map(sub => sendWebPush(sub, payload, config, fetchImpl).then(r => ({ sub, r }))),
  );
  for (const { sub, r } of results) {
    if (r.ok) {
      sent++;
    } else {
      failed++;
      if (r.gone && onGone) {
        try {
          onGone(sub.endpoint);
          pruned++;
        } catch {
          // 清理失败不影响主流程
        }
      }
    }
  }
  return { sent, failed, pruned };
}
