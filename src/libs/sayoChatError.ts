/**
 * サヨの要約・候補・自由入力の取得に失敗したことを表すエラー。
 * 画面が案内を出し分けられるよう、ai-chat の status を持つ（通信失敗・検証失敗は `error`）。
 */
import type { SayoMessageStatus } from '@/types/sayo';

/** 失敗を表す status（成功の ok・no_match・off_topic を除く） */
export type SayoFailureStatus = Exclude<SayoMessageStatus, 'ok' | 'no_match' | 'off_topic'>;

/** ai-chat の status つきのエラー。利用者の入力や応答の本文はメッセージに入れない */
export class SayoChatError extends Error {
  readonly status: SayoFailureStatus;

  /** @param status 失敗の種類 */
  constructor(status: SayoFailureStatus) {
    super(`sayo chat request failed: ${status}`);
    this.name = 'SayoChatError';
    this.status = status;
  }
}

/**
 * 捕まえた例外から失敗の種類を取り出す。SayoChatError 以外は `error` として扱う
 * @param e catch した値
 */
export const sayoFailureStatus = (e: unknown): SayoFailureStatus => (e instanceof SayoChatError ? e.status : 'error');
