/**
 * ai-chat（/api/chat/*）と /api/sayo-chat-status の応答の zod スキーマ。
 * 正本は katsumascore-ai-chat の schema/api.schema.json・article.schema.json。
 *
 * 【仮】と書いたものは、ai-chat に API とスキーマがまだ無い（2026-12-12 時点）。
 * ai-chat のスキーマが決まったら、ここと sayoChat.ts の CHAT_PATHS・送信本文を合わせる。
 */
import { z } from 'zod';

const remaining = z.number().int().min(0);

/** サイトの公開オリジン。記事と画像のURLは、このオリジンのものだけを使う */
const SITE_ORIGIN = 'https://katsumascore.blog';

/**
 * サイト内の絶対URLを、パス（クエリ込み）に直す。別オリジン・不正なURLは null
 * @param url ai-chat が返したURL
 */
export const toSitePath = (url: string): string | null => {
  if (!URL.canParse(url)) return null;
  const parsed = new URL(url);
  return parsed.origin === SITE_ORIGIN ? `${parsed.pathname}${parsed.search}` : null;
};

/** 記事カード（ArticleCard） */
export const articleCardSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  url: z.string().refine((url) => toSitePath(url) !== null),
  thumbnail: z.string(),
  category: z.string(),
  katsumaScore: z.number(),
  vod: z.array(z.string()),
  vodCheckedAt: z.string(),
});
export type ArticleCard = z.infer<typeof articleCardSchema>;

/** 会話の応答（MessageResponse）。成功も失敗も同じ形 */
export const messageResponseSchema = z.object({
  status: z.enum([
    'ok', 'off_topic', 'no_match', 'too_long', 'invalid_avatar', 'limit_user', 'limit_global', 'disabled', 'session_expired', 'error',
  ]),
  reply: z.string(),
  articles: z.array(articleCardSchema).max(3),
  spoiler: z.boolean(),
  remaining,
  expression: z.enum(['default', 'recommend', 'sorry', 'secret']),
});
export type MessageResponse = z.infer<typeof messageResponseSchema>;

/** GET /api/chat/health（HealthResponse） */
export const healthSchema = z.object({ enabled: z.boolean() });

/** GET /api/chat/session（手順書1.1の契約） */
export const sessionSchema = z.discriminatedUnion('joined', [
  z.object({ joined: z.literal(false) }),
  z.object({ joined: z.literal(true), remaining }),
]);

/** 【仮】POST /api/chat/articles/{id}/summary の成功応答。項目名は ArticleSummary・ArticleCard に揃える */
export const summaryResponseSchema = z.object({
  article: articleCardSchema,
  summarySafe: z.string().min(1),
  recommendFor: z.string(),
  moodTags: z.array(z.string()),
  remaining,
});

/** GET /api/sayo-chat-status と、その中継元の WP /wp-json/v1/sayo-chat-status（同じ形） */
export const statusSchema = z.object({
  visible: z.boolean(),
  paused: z.boolean(),
  message: z.string().nullable(),
  resumeAt: z.string().nullable(),
});
