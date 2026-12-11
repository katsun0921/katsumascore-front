import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSayoChatClient } from '../../src/libs/api/sayoChat';
import { SayoChatError, sayoFailureStatus } from '../../src/libs/sayoChatError';

type Call = { path: string; init: RequestInit; body: Record<string, unknown> };
type Reply = { status?: number; body?: unknown; text?: string; fail?: boolean };

/** 順に応答する fetch と、呼び出しの記録を持つクライアント */
const setup = (...replies: Reply[]) => {
  const calls: Call[] = [];
  let seq = 0;
  const fakeFetch = (async (path: string, init: RequestInit = {}) => {
    calls.push({ path, init, body: typeof init.body === 'string' ? JSON.parse(init.body) : {} });
    const reply = replies.shift();
    if (!reply || reply.fail) throw new TypeError('network');
    return new Response(reply.text ?? JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as typeof fetch;
  const client = createSayoChatClient({ fetch: fakeFetch, newRequestId: () => { seq += 1; return `req-${seq}`; } });
  return { client, calls };
};

const card = {
  id: 1234, title: '作品', url: 'https://katsumascore.blog/ja/movie/work', thumbnail: 'https://katsumascore.blog/media/2026/a.webp',
  category: '映画', katsumaScore: 4.2, vod: ['U-NEXT', 'Netflix'], vodCheckedAt: '2026/10/22',
};
const message = (patch: Record<string, unknown> = {}) => ({
  status: 'ok', avatarId: 'sayo', reply: '回答', articles: [card], suggestAvatar: null, spoiler: false, remaining: 27, expression: 'recommend', ...patch,
});
const failure = (status: string) => message({ status, avatarId: '', reply: '', articles: [], remaining: 0, expression: 'sorry' });
const summary = (patch: Record<string, unknown> = {}) => ({ article: card, summarySafe: '要約', recommendFor: '人に', moodTags: ['泣ける'], remaining: 26, ...patch });

const rejectsWith = (p: Promise<unknown>, status: string) =>
  assert.rejects(p, (e: unknown) => e instanceof SayoChatError && e.status === status);

test('参加確認：no-store の GET で、参加済み・未参加を返す。503・壊れた応答は投げる', async () => {
  const { client, calls } = setup({ body: { joined: true, remaining: 5 } }, { body: { joined: false } }, { status: 503, body: failure('error') }, { body: { joined: true } });
  assert.deepEqual(await client.getSession(), { joined: true, remaining: 5 });
  assert.equal(calls[0].path, '/api/chat/session');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.cache, 'no-store');
  assert.deepEqual(await client.getSession(), { joined: false });
  await assert.rejects(client.getSession());
  await assert.rejects(client.getSession());
});

test('health と表示フラグを読む。表示フラグの404・HTMLは投げる（出さない側に倒れる）', async () => {
  const { client, calls } = setup({ body: { enabled: false, mode: 'restricted' } }, { body: { visible: true, paused: false, message: null, resumeAt: null } }, { status: 404, text: '<html>' });
  assert.deepEqual(await client.getHealth(), { enabled: false });
  assert.equal((await client.getStatus('ja')).visible, true);
  assert.equal(calls[1].path, '/api/sayo-chat-status?lang=ja');
  await rejectsWith(client.getStatus('ja'), 'error');
});

test('会話：avatarId と articleId を送り、記事カードを画面用に直す', async () => {
  const { client, calls } = setup({ body: message() });
  const r = await client.sendMessage({ message: ' 見どころは？ ', articleId: 1234 });
  assert.equal(calls[0].path, '/api/chat/message');
  assert.deepEqual(calls[0].body, { avatarId: 'sayo', message: '見どころは？', articleId: 1234 });
  assert.equal(new Headers(calls[0].init.headers).get('content-type'), 'application/json');
  assert.equal(r.remaining, 27);
  assert.equal(r.expression, 'recommend');
  assert.deepEqual(r.articles[0], {
    id: 1234, title: '作品', href: '/ja/movie/work', category: '映画', score: 4.2, image: '/media/2026/a.webp',
    vodLabel: 'U-NEXT / Netflix', vodCheckedAt: '2026/10/22', moodTags: [],
  });
});

test('会話：HTTPのコードにかかわらず本文の status を読む', async () => {
  for (const [http, status] of [[401, 'session_expired'], [403, 'session_expired'], [429, 'limit_user'], [429, 'limit_global'], [503, 'disabled'], [502, 'error'], [400, 'invalid_avatar']] as const) {
    const { client, calls } = setup({ status: http, body: failure(status) });
    assert.equal((await client.sendMessage({ message: '質問' })).status, status);
    assert.equal(calls.length, 1, '自動の再送をしない');
  }
});

test('会話：残り回数が分からない失敗の remaining: 0 を、残り0と取り違えない', async () => {
  for (const status of ['error', 'disabled', 'session_expired', 'invalid_avatar']) {
    const { client } = setup({ status: 503, body: failure(status) });
    assert.equal((await client.sendMessage({ message: '質問' })).remaining, undefined, status);
  }
  const { client } = setup({ status: 429, body: failure('limit_user') });
  assert.equal((await client.sendMessage({ message: '質問' })).remaining, 0);
});

test('会話：通信失敗・HTML・型違い・サイト外のURLは error。1回しか送らない', async () => {
  const bad: Reply[] = [
    { fail: true }, { status: 502, text: '<html>' }, { body: message({ remaining: -1 }) }, { body: message({ status: 'unknown' }) },
    { body: message({ expression: 'thinking' }) }, { body: message({ articles: [{ ...card, url: 'javascript:alert(1)' }] }) },
    { body: message({ articles: [{ ...card, url: 'https://example.com/x' }] }) },
  ];
  for (const reply of bad) {
    const { client, calls } = setup(reply);
    assert.equal((await client.sendMessage({ message: '質問' })).status, 'error');
    assert.equal(calls.length, 1);
  }
});

test('会話：サイト外・空の画像は出さない', async () => {
  for (const thumbnail of ['', 'https://example.com/a.webp']) {
    const { client } = setup({ body: message({ articles: [{ ...card, thumbnail }] }) });
    assert.equal((await client.sendMessage({ message: '質問' })).articles[0].image, null);
  }
});

test('会話：200字はコードポイントで数え、超過・空は送らない', async () => {
  const { client, calls } = setup({ body: message() });
  assert.equal((await client.sendMessage({ message: '🎬'.repeat(200) })).status, 'ok');
  assert.equal((await client.sendMessage({ message: '🎬'.repeat(201) })).status, 'too_long');
  assert.equal((await client.sendMessage({ message: '　 ' })).status, 'error');
  assert.equal(calls.length, 1);
});

test('要約：requestId つきの POST。成功するたびに新しい requestId を使う', async () => {
  const { client, calls } = setup({ body: summary() }, { body: summary({ remaining: 25 }) });
  const r = await client.getSummary(1234);
  assert.equal(calls[0].path, '/api/chat/articles/1234/summary');
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(calls[0].body, { requestId: 'req-1' });
  assert.equal(r.summary, '要約');
  assert.equal(r.remaining, 26);
  assert.deepEqual(r.article.moodTags, ['泣ける']);
  await client.getSummary(1234);
  assert.equal(calls[1].body.requestId, 'req-2');
});

test('要約：応答が届かなければ、やり直しは同じ requestId。別の記事には使わない', async () => {
  const other = summary({ article: { ...card, id: 5 } });
  const { client, calls } = setup({ fail: true }, { body: other }, { status: 502, text: '<html>' }, { body: summary() });
  await rejectsWith(client.getSummary(1234), 'error');
  assert.equal(calls.length, 1, '自動の再送をしない');
  await client.getSummary(5);
  await rejectsWith(client.getSummary(1234), 'error');
  await client.getSummary(1234);
  assert.deepEqual(calls.map((c) => c.body.requestId), ['req-1', 'req-2', 'req-1', 'req-1']);
});

test('要約：失敗の status を返し、次は新しい requestId を使う', async () => {
  const { client, calls } = setup({ status: 429, body: failure('limit_user') }, { status: 503, body: failure('disabled') }, { status: 401, body: failure('session_expired') });
  await rejectsWith(client.getSummary(1), 'limit_user');
  await rejectsWith(client.getSummary(1), 'disabled');
  await rejectsWith(client.getSummary(1), 'session_expired');
  assert.deepEqual(calls.map((c) => c.body.requestId), ['req-1', 'req-2', 'req-3']);
});

test('要約：別の記事の応答は error にする', async () => {
  const { client } = setup({ body: summary({ article: { ...card, id: 9 } }) });
  await rejectsWith(client.getSummary(1234), 'error');
});

test('要約：同時に重なった同じ取得は、1回の通信にまとめる', async () => {
  const { client, calls } = setup({ body: summary() });
  const [a, b] = await Promise.all([client.getSummary(1234), client.getSummary(1234)]);
  assert.equal(calls.length, 1);
  assert.equal(a, b);
});

test('候補：requestId つきで送り、カテゴリが違えば別の requestId。0件は no_match の返事を返す', async () => {
  const empty = message({ status: 'no_match', reply: 'ありません', articles: [], expression: 'sorry' });
  const { client, calls } = setup({ fail: true }, { body: empty }, { status: 429, body: failure('limit_user') });
  await rejectsWith(client.searchByMood({ label: '泣ける' }, '映画'), 'error');
  const r = await client.searchByMood({ label: '泣ける' }, 'アニメ');
  assert.deepEqual([r.source, r.reply, r.articles.length], ['tags', 'ありません', 0]);
  await rejectsWith(client.searchByMood({ label: '泣ける' }, '映画'), 'limit_user');
  assert.deepEqual(calls.map((c) => c.body.requestId), ['req-1', 'req-2', 'req-1']);
  assert.deepEqual([calls[0].body.mood, calls[0].body.category], ['泣ける', '映画']);
});

test('自由入力：/message の結果を返し、失敗は status つきで投げる', async () => {
  const { client } = setup({ body: message() }, { body: message({ status: 'off_topic', articles: [] }) }, { status: 401, body: failure('session_expired') });
  assert.equal((await client.searchFree('質問')).source, 'llm');
  assert.equal((await client.searchFree('質問')).articles.length, 0);
  await rejectsWith(client.searchFree('質問'), 'session_expired');
  await rejectsWith(client.searchFree('あ'.repeat(201)), 'too_long');
});

test('自由入力：結末に触れる返事の spoiler を落とさない。カテゴリは送らない（すべての記事から探す）', async () => {
  const { client, calls } = setup({ body: message({ spoiler: true, expression: 'secret' }) }, { body: message() });
  assert.equal((await client.searchFree('結末は？')).spoiler, true);
  assert.equal((await client.searchFree('質問')).spoiler, false);
  assert.deepEqual(Object.keys(calls[0].body).sort(), ['avatarId', 'message']);
});

test('失敗の種類：SayoChatError 以外は error。メッセージに入力を含めない', () => {
  assert.equal(sayoFailureStatus(new Error('x')), 'error');
  assert.equal(sayoFailureStatus(new SayoChatError('disabled')), 'disabled');
});
