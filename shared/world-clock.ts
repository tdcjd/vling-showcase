/**
 * 世界时钟：真实时间锚点 + 倍率推进，可暂停与手动设定。
 * 只提供时间本身，不驱动自主模拟或离线事件。
 */
export const CLOCK_RATES = [1, 60, 1440] as const;
export const MAX_CLOCK_RATE = 100000;

export interface WorldClock {
  worldId: string;
  worldTime: string;
  paused: boolean;
  /** 世界时间相对真实时间的倍率，1 表示同步流逝。 */
  rate: number;
  anchorWorldTime: string;
  anchorReal: string;
}

export interface ClockPatch {
  paused?: boolean;
  rate?: number;
  worldTime?: string;
}

export function computeWorldTime(input: {
  anchorWorldTime: string; anchorReal: string; rate: number; paused: boolean; nowMs: number;
}): string {
  const anchorWorld = Date.parse(input.anchorWorldTime);
  const anchorReal = Date.parse(input.anchorReal);
  if (Number.isNaN(anchorWorld) || Number.isNaN(anchorReal)) return new Date(input.nowMs).toISOString();
  if (input.paused) return new Date(anchorWorld).toISOString();
  const advanced = anchorWorld + (input.nowMs - anchorReal) * input.rate;
  return new Date(advanced).toISOString();
}

export function validateClockPatch(patch: ClockPatch): string | null {
  if (patch.rate !== undefined &&
      (!Number.isFinite(patch.rate) || patch.rate <= 0 || patch.rate > MAX_CLOCK_RATE)) {
    return '倍率必须在 0 到 ' + MAX_CLOCK_RATE + ' 之间';
  }
  if (patch.worldTime !== undefined && Number.isNaN(Date.parse(patch.worldTime))) return '世界时间格式无效';
  return null;
}
