import type { ErrorCode } from '../shared/chat.ts';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  /** 可选的具体原因；没有时接口回落到该错误码的通用文案。 */
  readonly detail?: string;

  constructor(code: ErrorCode, status = 500, detail?: string) {
    super(detail ?? code);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}
