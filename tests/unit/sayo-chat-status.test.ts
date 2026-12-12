import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NextApiRequest, NextApiResponse } from 'next';

// WP の取得先はモジュールを読むときに決まるため、読み込む前に設定する
process.env.WP_API_URL = 'https://cms.example.test/wp-json/wp/v2';
process.env.USE_WP_MOCK = 'false';

type Reply = { status?: number; body?: unknown; text?: string; stream?: ReadableStream<Uint8Array>; fail?: boolean };
const replies: Reply[] = [];
const requested: { url: string; cache?: RequestCache; signal?: AbortSignal | null }[] = [];
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  requested.push({ url: String(input), cache: init?.cache, signal: init?.signal });
  const reply = replies.shift();
  if (!reply || reply.fail) throw new TypeError('network');
  return new Response(reply.stream ?? reply.text ?? JSON.stringify(reply.body), { status: reply.status ?? 200, headers: { 'content-type': 'application/json' } });
}) as typeof fetch;

/** 環境変数を設定したあとで読み込む（cjs 変換のため、トップレベルの await は使えない） */
const load = async () => ({
  parseSayoChatStatus: (await import('../../src/libs/api/wordpress/endpoints/sayoChatStatus')).parseSayoChatStatus,
  handler: (await import('../../src/pages/api/sayo-chat-status')).default,
});

/** API ルートを呼び、ステータス・ヘッダー・本文を記録する */
const call = async (query: Record<string, string> = {}, method = 'GET') => {
  const out: { status?: number; headers: Record<string, string>; body?: unknown } = { headers: {} };
  const res = {
    setHeader: (k: string, v: string) => { out.headers[k.toLowerCase()] = v; return res; },
    status: (s: number) => { out.status = s; return res; },
    json: (b: unknown) => { out.body = b; return res; },
  } as unknown as NextApiResponse;
  const { handler } = await load();
  await handler({ method, query } as unknown as NextApiRequest, res);
  return out;
};

const flags = { visible: true, paused: true, message: 'お休み中です', resumeAt: '2026-12-01T00:00:00+09:00' };

test('検証：型に合わない応答は null。visible: false なら停止と案内を返さない', async () => {
  const { parseSayoChatStatus } = await load();
  assert.equal(parseSayoChatStatus({ visible: 'yes' }), null);
  assert.equal(parseSayoChatStatus('<html>'), null);
  assert.deepEqual(parseSayoChatStatus({ ...flags, visible: false }), { visible: false, paused: false, message: null, resumeAt: null });
  assert.deepEqual(parseSayoChatStatus({ ...flags, paused: false }), { visible: true, paused: false, message: null, resumeAt: null });
  assert.deepEqual(parseSayoChatStatus(flags), flags);
});

test('中継：lang を WP に渡して no-store で読み、30秒キャッシュで返す。ja・en 以外は ja', async () => {
  replies.push({ body: flags }, { body: flags });
  const r = await call({ lang: 'en' });
  const englishRequest = requested.at(-1);
  await call({ lang: 'fr' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, flags);
  assert.equal(r.headers['cache-control'], 'public, s-maxage=30, stale-while-revalidate=30');
  assert.equal(englishRequest?.url, 'https://cms.example.test/wp-json/v1/sayo-chat-status?lang=en');
  assert.equal(englishRequest?.cache, 'no-store');
  assert.equal(requested.at(-1)?.url, 'https://cms.example.test/wp-json/v1/sayo-chat-status?lang=ja');
});

test('中継：WP の失敗・壊れた応答・通信失敗は 503 でキャッシュしない。再試行しない', async () => {
  const before = requested.length;
  replies.push({ status: 501, body: { code: 'acf_missing' } }, { text: '<html>' }, { fail: true });
  for (let i = 0; i < 3; i += 1) {
    const r = await call();
    assert.equal(r.status, 503);
    assert.equal(r.headers['cache-control'], 'no-store');
  }
  assert.equal(requested.length - before, 3);
});

test('中継：WP の JSON 本文が途中で止まっても約3秒で 503 を返し、通信を中止する', { timeout: 6000 }, async () => {
  let finishBody: (() => void) | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"visible":'));
      finishBody = () => controller.close();
    },
  });
  replies.push({ stream });
  const before = requested.length;
  const started = performance.now();
  try {
    const r = await call();
    const elapsed = performance.now() - started;
    assert.equal(r.status, 503);
    assert.equal(r.headers['cache-control'], 'no-store');
    assert.ok(elapsed >= 2900 && elapsed < 5000, `中継に ${elapsed} ms かかった`);
    assert.equal(requested.length - before, 1);
    assert.equal(requested.at(-1)?.signal?.aborted, true);
  } finally {
    finishBody?.();
  }
});

test('中継：GET 以外は 405 で、WP に問い合わせない', async () => {
  const before = requested.length;
  const r = await call({}, 'POST');
  assert.equal(r.status, 405);
  assert.equal(r.headers['allow'], 'GET');
  assert.equal(requested.length, before);
});
