export const PROFILE_SECTIONS = [
  { key: 'identity', label: '基础身份', fields: [
    { key: 'name', label: '姓名' }, { key: 'gender', label: '性别' },
    { key: 'age', label: '年龄' }, { key: 'identity', label: '身份' },
    { key: 'world', label: '所属世界' }, { key: 'sect', label: '所属宗门' },
    { key: 'realm', label: '当前境界' }, { key: 'techniques', label: '已学功法' },
  ] },
  { key: 'appearance', label: '外貌设定', fields: [
    { key: 'hair', label: '发型' }, { key: 'clothing', label: '服装' },
    { key: 'face', label: '面容' }, { key: 'build', label: '身材' },
    { key: 'appearance', label: '外貌特征' },
  ] },
  { key: 'personality', label: '性格设定', fields: [
    { key: 'corePersonality', label: '核心性格' }, { key: 'traits', label: '性格特点' },
    { key: 'emotions', label: '情绪表达方式' }, { key: 'habits', label: '行为习惯' },
  ] },
  { key: 'voice', label: '语言风格', fields: [
    { key: 'address', label: '对用户的称呼' }, { key: 'speakingStyle', label: '日常说话风格' },
    { key: 'situations', label: '场景表达' }, { key: 'catchphrases', label: '口头习惯' },
  ] },
  { key: 'background', label: '背景经历', fields: [
    { key: 'backgroundSummary', label: '背景摘要' }, { key: 'origin', label: '出身' },
    { key: 'upbringing', label: '成长经历' }, { key: 'firstMeeting', label: '初次相遇' },
    { key: 'keyEvents', label: '关键事件' }, { key: 'currentExperience', label: '当前经历' },
  ] },
  { key: 'relationship', label: '关系设定', fields: [
    { key: 'relationship', label: '与用户的关系' }, { key: 'sharedEvents', label: '已确认的共同经历' },
    { key: 'relationshipState', label: '当前关系状态' }, { key: 'relationshipFuture', label: '关系发展方向' },
  ] },
  { key: 'world', label: '世界观约束', fields: [
    { key: 'worldRules', label: '世界基本规则' }, { key: 'knownPeople', label: '已知人物' },
    { key: 'factions', label: '已知宗门与势力' }, { key: 'cultivation', label: '修炼体系' },
    { key: 'knowledge', label: '角色知情范围' }, { key: 'behaviorRules', label: '角色行为约束' },
  ] },
] as const;

export type ProfileFieldKey = (typeof PROFILE_SECTIONS)[number]['fields'][number]['key'];
export const PROFILE_FIELDS = PROFILE_SECTIONS.flatMap<{ key: ProfileFieldKey; label: string }>(section => section.fields);
export const PROFILE_TEXT_LIMIT = 600;
export const PROFILE_SOURCE_LIMIT = 180;

export interface ProfileSetting {
  key: ProfileFieldKey;
  text: string;
  status: 'confirmed' | 'pending';
  source: string;
}

export interface ProfileVersionSummary {
  version: number;
  createdAt: string;
  source: 'legacy' | 'initial' | 'user' | 'restore';
  status: 'published';
  baseVersion: number | null;
  restoredFrom: number | null;
  changed: ProfileFieldKey[];
}

export interface ProfileVersion extends ProfileVersionSummary {
  settings: ProfileSetting[];
}

export interface ProfileDraft {
  status: 'draft';
  baseVersion: number;
  revision: string;
  updatedAt: string;
  settings: ProfileSetting[];
}

export interface ProfileWorkspace {
  current: ProfileVersion;
  draft: ProfileDraft | null;
  history: ProfileVersionSummary[];
}

export function completeProfile(settings: ProfileSetting[]): ProfileSetting[] {
  const byKey = new Map(settings.map(setting => [setting.key, setting]));
  return PROFILE_FIELDS.map(({ key }) => byKey.get(key) ?? { key, text: '', status: 'pending', source: '' });
}

export function diffProfile(before: ProfileSetting[], after: ProfileSetting[]) {
  const right = completeProfile(after);
  return completeProfile(before).flatMap((left, index) => {
    const next = right[index]!;
    return left.status !== next.status || left.text !== next.text || left.source !== next.source
      ? [{ key: left.key, before: left, after: next }] : [];
  });
}
