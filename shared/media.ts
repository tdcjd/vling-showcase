/**
 * Phase I：角色表情包与主动发图共享协议、意图标签解析、匹配算法与冷却门控。
 */
export type MediaKind = 'sticker' | 'photo';

export interface MediaAsset {
  id: string;
  characterId: string;
  kind: MediaKind;
  label: string;
  tags: string;
  mimeType: string;
  fileName: string;
  url: string;
  source: 'upload' | 'generated';
  createdAt: string;
}

export interface MessageAttachment {
  id: string;
  messageId: string;
  kind: MediaKind;
  url: string;
  caption: string;
  assetId: string | null;
}

export interface ImageProviderSettingsView {
  enabled: boolean;
  baseUrl: string;
  model: string;
  keyConfigured: boolean;
  keyHint: string;
  dailyLimit: number;
  usedToday: number;
  updatedAt: string | null;
}

export interface ImageProviderSettingsInput {
  enabled: boolean;
  baseUrl: string;
  model: string;
  apiKey?: string;
  dailyLimit: number;
}

