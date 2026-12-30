export const EMOTION_LABELS = {
  calm: '平静', happy: '开心', joyful: '高兴', excited: '兴奋', shy: '害羞', curious: '好奇',
  disappointed: '失落', sad: '难过', worried: '担忧', angry: '生气', hurt: '委屈',
  tired: '疲惫', nervous: '紧张', surprised: '惊讶', expectant: '期待',
} as const;

export const STATE_EVENT_LABELS = {
  good_news: '好消息', praise: '肯定', support: '帮助', shared_experience: '共同经历',
  conflict: '争执', apology: '道歉', reconciliation: '和解', appointment_completed: '履约',
  appointment_missed: '失约', attitude: '态度表达', role_event: '角色经历',
} as const;

export type Emotion = keyof typeof EMOTION_LABELS;
export type StateEventKind = keyof typeof STATE_EVENT_LABELS;
export const STATE_EVENT_TEXT_LIMIT = 300;

export interface StateEvent {
  id: string;
  characterId: string;
  kind: StateEventKind;
  status: 'pending' | 'confirmed' | 'discarded';
  text: string;
  occurredAt: string;
  updatedAt: string;
  revision: number;
  emotion: Emotion | null;
  temperament: 'warm' | 'reserved' | 'balanced';
  editable?: boolean;
  source: { kind: 'message' | 'memory'; messageId?: string; sessionId?: string; memoryId?: string };
}

export interface StateEventView extends StateEvent {
  processed: boolean;
  moodChange: string | null;
  relationshipChange: string | null;
}

export interface CharacterState {
  characterId: string;
  mood: {
    type: Emotion;
    strength: '平稳' | '轻微' | '明显' | '强烈';
    reason: string;
    changedAt: string | null;
    durationHours: number | null;
    recoversAt: string | null;
    eventId: string | null;
  };
  relationship: {
    description: string;
    familiarity: string;
    trust: string;
    closeness: string;
    recent: { eventId: string; occurredAt: string; description: string }[];
  };
  events: StateEventView[];
  chatTurns?: number;
}
