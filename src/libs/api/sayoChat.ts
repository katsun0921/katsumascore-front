/**
 * 本番の SayoClient。ブラウザから同一オリジンの ai-chat（/api/chat/*）を呼び、zod で検証して画面用の型に直す。
 * - 相対パスだけを使う（ai-chat は Origin が一致しない POST を拒否する）
 * - 自動の再送はしない。質問・回答・Cookie をログに出さない
 * - HTTP のコードにかかわらず本文を読む。検証に合わないときは `error`
 *
 * TOP・リストへの組み込み（G8）で `useSayoClient(sayoChatClient)` に渡すまで、テスト以外からは使わない。削除しないこと。
 */
import type { z } from 'zod';
import { SayoChatError } from '@/libs/sayoChatError';
import type { SayoFailureStatus } from '@/libs/sayoChatError';
import type { SayoArticle, SayoClient, SayoMessageResult, SayoMessageStatus, SayoSearchResult } from '@/types/sayo';
import { healthSchema, messageResponseSchema, sessionSchema, statusSchema, summaryResponseSchema, toSitePath } from './sayoChat.schema';
import type { ArticleCard, MessageResponse } from './sayoChat.schema';

const AVATAR_ID = 'sayo';

/** ai-chat の MAX_INPUT_CHARS。コードポイントで数える */
const MAX_MESSAGE_CHARS = 200;

const CHAT_PATHS = {
  status: '/api/sayo-chat-status',
  health: '/api/chat/health',
  session: '/api/chat/session',
  message: '/api/chat/message',
  summary: (id: number) => `/api/chat/articles/${id}/summary`,
  /** 【仮】候補のパスは ai-chat で未定（POST であることだけ決まっている） */
  moodSearch: '/api/chat/articles',
} as const;

/** 応答の remaining を信用できる status。ほかの失敗では、ai-chat が実際の残りと関係なく 0 を返すことがある */
const REMAINING_KNOWN: readonly SayoMessageStatus[] = ['ok', 'no_match', 'off_topic', 'too_long', 'limit_user', 'limit_global'];

/** 回答として表示する status */
const isAnswer = (status: SayoMessageStatus): status is Exclude<SayoMessageStatus, SayoFailureStatus> =>
  status === 'ok' || status === 'no_match' || status === 'off_topic';

export type SayoChatDeps = {
  fetch?: typeof fetch;
  /** requestId を作る（テストで差し替える） */
  newRequestId?: () => string;
};

/** ai-chat の記事カードを画面用に直す。サイト外の画像は出さない */
const toArticle = (card: ArticleCard): SayoArticle => ({
  id: card.id,
  title: card.title,
  // 検証済みなので null にはならない
  href: toSitePath(card.url) ?? '/',
  category: card.category,
  score: card.katsumaScore,
  image: toSitePath(card.thumbnail),
  vodLabel: card.vod.length > 0 ? card.vod.join(' / ') : undefined,
  vodCheckedAt: card.vodCheckedAt || undefined,
  moodTags: [],
});

/** 会話の応答を画面用に直す */
const toMessageResult = (r: MessageResponse): SayoMessageResult => ({
  status: r.status,
  reply: r.reply,
  articles: r.articles.map(toArticle),
  spoiler: r.spoiler,
  remaining: REMAINING_KNOWN.includes(r.status) ? r.remaining : undefined,
  expression: r.expression,
});

/** 通信せずに返す失敗 */
const failedMessage = (status: SayoFailureStatus): SayoMessageResult =>
  ({ status, reply: '', articles: [], spoiler: false, expression: 'sorry' });

/** 会話の結果を、探した結果に直す。失敗なら SayoChatError を投げる */
const toSearchResult = (source: SayoSearchResult['source'], r: SayoMessageResult): SayoSearchResult => {
  if (!isAnswer(r.status)) throw new SayoChatError(r.status);
  return { source, reply: r.reply, articles: r.articles, spoiler: r.spoiler, remaining: r.remaining };
};

/**
 * 本番の SayoClient を作る
 * @param deps fetch と requestId の生成（省略時はブラウザの標準）
 */
export const createSayoChatClient = (deps: SayoChatDeps = {}): SayoClient => {
  const doFetch: typeof fetch = deps.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const newRequestId = deps.newRequestId ?? (() => crypto.randomUUID());

  /** 応答が届かなかった要求の requestId。利用者が同じ操作をやり直したときに使い、二重に数えないようにする */
  const pendingIds = new Map<string, string>();
  /** 送信中の要求。同じ操作が重なったら（StrictMode の再実行など）1つにまとめる */
  const inFlight = new Map<string, Promise<unknown>>();

  /** 取得して JSON を読む。通信失敗・JSON でない本文は SayoChatError('error') */
  const requestJson = async (path: string, init: RequestInit): Promise<{ ok: boolean; body: unknown }> => {
    try {
      const res = await doFetch(path, { ...init, cache: 'no-store' });
      return { ok: res.ok, body: await res.json() };
    } catch {
      throw new SayoChatError('error');
    }
  };

  /** 検証して返す。合わなければ SayoChatError('error') */
  const parse = <T>(schema: z.ZodType<T>, body: unknown): T => {
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new SayoChatError('error');
    return parsed.data;
  };

  const get = async <T>(path: string, schema: z.ZodType<T>): Promise<T> => {
    const { ok, body } = await requestJson(path, { method: 'GET' });
    if (!ok) throw new SayoChatError('error');
    return parse(schema, body);
  };

  const post = (path: string, body: Record<string, unknown>) => requestJson(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  /**
   * 回数を数える要求（要約・候補）を、requestId つきで送る。
   * 検証できる応答が届いたら requestId を捨て、届かなければ残す（同じ操作のやり直しで再利用する）
   * @param path 送信先
   * @param payload requestId 以外の本文
   * @param read 応答を読む。失敗応答なら SayoChatError を返す（投げるのは、読めない応答のときだけ）
   */
  const postCounted = <T>(path: string, payload: Record<string, unknown>, read: (r: { ok: boolean; body: unknown }) => T | SayoChatError): Promise<T> => {
    const key = JSON.stringify([path, payload]);
    const running = inFlight.get(key);
    if (running) return running as Promise<T>;
    const requestId = pendingIds.get(key) ?? newRequestId();
    pendingIds.set(key, requestId);
    const run = async (): Promise<T> => {
      const result = read(await post(path, { ...payload, requestId }));
      pendingIds.delete(key);
      if (result instanceof SayoChatError) throw result;
      return result;
    };
    const promise = run().finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  };

  const sendMessage: SayoClient['sendMessage'] = async ({ message, articleId }) => {
    const text = message.trim();
    if (text === '') return failedMessage('error');
    if (Array.from(text).length > MAX_MESSAGE_CHARS) return failedMessage('too_long');
    try {
      const { body } = await post(CHAT_PATHS.message, { avatarId: AVATAR_ID, message: text, articleId });
      return toMessageResult(parse(messageResponseSchema, body));
    } catch {
      return failedMessage('error');
    }
  };

  return {
    getStatus: (lang) => get(`${CHAT_PATHS.status}?lang=${lang}`, statusSchema),
    getHealth: () => get(CHAT_PATHS.health, healthSchema),
    getSession: () => get(CHAT_PATHS.session, sessionSchema),
    getSummary: (articleId) => postCounted(CHAT_PATHS.summary(articleId), {}, ({ ok, body }) => {
      if (!ok) {
        const { status } = parse(messageResponseSchema, body);
        return new SayoChatError(isAnswer(status) ? 'error' : status);
      }
      const r = parse(summaryResponseSchema, body);
      // 別の記事の要約を取り違えて表示しない
      if (r.article.id !== articleId) return new SayoChatError('error');
      return {
        articleId,
        lead: `『${r.article.title}』は、こんな作品です。`,
        summary: r.summarySafe,
        recommendFor: r.recommendFor,
        moodTags: r.moodTags,
        article: { ...toArticle(r.article), moodTags: r.moodTags },
        remaining: r.remaining,
      };
    }),
    // 【仮】応答は /message と同じ形とみなす
    searchByMood: (chip, category) => postCounted(CHAT_PATHS.moodSearch, { mood: chip.label, category }, ({ body }) => {
      const r = toMessageResult(parse(messageResponseSchema, body));
      return isAnswer(r.status) ? toSearchResult('tags', r) : new SayoChatError(r.status);
    }),
    // /message にカテゴリの絞り込みは無い。すべての記事から探すことを、画面にもそのまま示す（フロント仕様§8の4）
    searchFree: async (query) => toSearchResult('llm', await sendMessage({ message: query })),
    sendMessage,
  };
};

/** ページで使う本番の SayoClient */
export const sayoChatClient = createSayoChatClient();
