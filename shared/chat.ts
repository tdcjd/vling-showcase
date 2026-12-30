export interface Character {
  id: string;
  name: string;
  identity: string;
  personality: string;
  background: string;
  voice: string;
  worldId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string;
  characterId: string;
  createdAt: string;
  profileVersion: number;
  /** 会话绑定的世界分支；历史会话属于主干。 */
  branchId: string;
  /** 分支状态；归档分支的会话只读。 */
  branchStatus: 'active' | 'archived';
  /** 首条用户消息的摘要，供会话列表预览与搜索。 */
  summary: string;
  /** 会话内消息条数。 */
  messageCount: number;
}

export interface Workspace {
  characters: Pick<Character, 'id' | 'name' | 'worldId'>[];
  archivedCharacters: Pick<Character, 'id' | 'name'>[];
  sessions: Session[];
}

export type MessageStatus = 'pending' | 'complete' | 'failed' | 'stopped';

export const errors = {
  key_missing: '请先在电脑上的 .env 中设置 DEEPSEEK_API_KEY，然后重启 V灵。',
  upstream_auth: 'DeepSeek 拒绝了凭据，请检查 API Key 或模型权限。',
  upstream_balance: 'DeepSeek 账户余额不足，请处理后重试。',
  upstream_rate: 'DeepSeek 请求过于频繁，请稍后重试。',
  upstream_error: 'DeepSeek 暂时无法完成请求，请检查模型配置或稍后重试。',
  network: '连接暂时中断，请检查网络后重试。',
  timeout: '请求超时，请稍后重试。',
  stream_interrupted: '回复流提前结束，已保留收到的部分内容。',
  memory_changed: '这一轮生成期间记忆已更新。可以重试以使用最新记忆。',
  state_changed: '这一轮生成期间角色状态已更新。可以重试以使用修订后的状态。',
  state_conflict: '这条状态事件已更新，请重新读取后再修改。',
  withdrawn_state_source: '该消息对应的状态事件已修订。请发送新消息继续。',
  withdrawn_source: '这条消息对应的记忆已更新或删除。请发送一条新消息继续。',
  output_limit: '回复超出了长度限制，已保留收到的部分内容。',
  restarted: '生成期间服务已重启，可以重试这条消息。',
  busy: '当前对话仍在生成回复，请稍后再试。',
  invalid_request: '请求格式有误，请刷新后重试。',
  not_found: '未找到这条对话记录，请刷新后重试。',
  character_archived: '该角色已归档，历史记录可查阅。',
  branch_archived: '该会话属于已归档的分支，仅供查看。请切换到活动分支开新会话。',
  conflict: '这条消息的状态已变化，请刷新后重试。',
  profile_conflict: '角色档案已在别处更新。请重新打开档案后再试。',
  profile_draft_exists: '请先发布或放弃已保存的草稿，再恢复历史版本。',
  profile_no_changes: '草稿与当前生效档案相同，无需发布。',
  access: '请通过 V灵 的本机地址或已配置的测试地址访问。',
  auth_required: '请先输入访问口令以进入 V灵。',
  internal: '本地服务未能完成请求，请稍后重试。',
} as const;

export type ErrorCode = keyof typeof errors;

export interface MessageAlternative {
  index: number;
  text: string;
  createdAt: string;
}

export interface Message {
  id: string;
  sessionId: string;
  characterId: string;
  role: 'user' | 'assistant';
  text: string;
  status: MessageStatus;
  replyTo: string | null;
  attemptId: string | null;
  errorCode: ErrorCode | null;
  attachments?: import('./media.ts').MessageAttachment[];
  alternatives?: MessageAlternative[];
  activeAlternativeIndex?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  character: Character;
  session: Session;
  messages: Message[];
}

export interface SessionSnapshot extends Conversation {
  model: { configured: boolean; name: string };
}

export interface NewTurn {
  sessionId: string;
  userMessageId: string;
  text: string;
}

export type ChatEvent =
  | { type: 'start'; user: Message; assistant: Message }
  | { type: 'delta'; messageId: string; text: string; replace: boolean }
  | { type: 'attachments'; messageId: string; attachments: import('./media.ts').MessageAttachment[] }
  | { type: 'finish'; message: Message };

export const MESSAGE_LIMIT = 4000;
