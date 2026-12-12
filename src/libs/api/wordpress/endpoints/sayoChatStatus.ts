/**
 * サヨ（AIチャット）の表示・停止フラグ（`/wp-json/v1/sayo-chat-status`）。
 *
 * Next の API ルート `/api/sayo-chat-status` から呼ぶ。ブラウザに WordPress の URL を出さないための中継。
 * 公開判断のフラグなので、確かめられないとき（未設定・モック・通信失敗・応答が型に合わない）は null を返し、
 * 呼び出し側でサヨを出さない側に倒す。再試行はしない（利用者を待たせず、次の取得に任せる）。
 *
 * @see katsumascore_wordpress_theme/docs/feature/SAYO_CHAT_STATUS_API_SPEC.md
 */
import { statusSchema } from "@/libs/api/sayoChat.schema";
import { isWpMockMode } from "@/libs/wpMockMode";
import type { SayoStatus } from "@/types/sayo";
import { wpRestBaseUrl } from "../client";
import { wpFetch } from "../transport";

/** WordPress を待つ上限。超えたら出さない側に倒す */
const SAYO_STATUS_TIMEOUT_MS = 3000;

/**
 * WordPress の応答を検証し、フラグ同士の決まりに揃える。型に合わなければ null
 * - `visible: false` なら `paused` は常に false
 * - 止めていないときは、案内文と再開予定を返さない
 * @param json `/v1/sayo-chat-status` の本文
 */
export const parseSayoChatStatus = (json: unknown): SayoStatus | null => {
  const parsed = statusSchema.safeParse(json);
  if (!parsed.success) return null;
  const { visible, paused, message, resumeAt } = parsed.data;
  const stopped = visible && paused;
  return { visible, paused: stopped, message: stopped ? message : null, resumeAt: stopped ? resumeAt : null };
};

/**
 * 表示・停止フラグを取得する。確かめられないときは null（サヨを出さない）
 * @param lang 案内文の言語
 */
export const getSayoChatStatus = async (lang: "ja" | "en"): Promise<SayoStatus | null> => {
  if (isWpMockMode() || !wpRestBaseUrl) return null;
  try {
    const res = await wpFetch(`${wpRestBaseUrl}/v1/sayo-chat-status?lang=${lang}`, {
      signal: AbortSignal.timeout(SAYO_STATUS_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return parseSayoChatStatus((await res.json()) as unknown);
  } catch {
    return null;
  }
};
