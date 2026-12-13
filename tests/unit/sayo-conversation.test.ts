import assert from 'node:assert/strict';
import test from 'node:test';
import { formatSayoConversation } from '../../src/libs/sayoConversation';
import type { SayoConversationTurn } from '../../src/types/sayo';

const sentAt = Date.parse('2026-12-12T15:01:00Z');
const options = { hiddenReply: '結末に触れる返事です。', exportedAt: sentAt + 120_000 };
const turn: SayoConversationTurn = {
  sentAt, question: '=リングについて', status: 'ok', spoiler: false, hidden: false, remaining: 29,
  reply: '1行目\n2行目\t「"引用"」\r\n3行目',
  articles: [
    { id: 12, title: 'リング', href: '/ja/movie/ring', category: '映画', image: null, moodTags: [] },
    { id: 24, title: '別の作品', href: '/ja/movie/other', category: '映画', image: null, moodTags: [] },
  ],
};

test('シート用は日本時間・画面の番号・カードを含む10列で、改行・タブ・引用符を同じセルに保持する', () => {
  const failure = { ...turn, question: '質問2', status: 'error', articles: [], reply: '返事を受け取れませんでした。' } satisfies SayoConversationTurn;
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://katsumascore.blog';
  const expected = [
    '2026-12-13 00:01\t1\t\'=リングについて\tok\tなし\t29\t"1行目\n2行目\t「""引用""」\r\n3行目"\t12｜24\tリング｜別の作品',
    `${origin}/ja/movie/ring｜${origin}/ja/movie/other`,
  ].join('\t');
  const second = '2026-12-13 00:01\t2\t質問2\terror\tなし\t29\t返事を受け取れませんでした。\t\t\t';
  assert.equal(formatSayoConversation([turn, failure], 'sheet', options), `${expected}\n${second}`);
  assert.equal(formatSayoConversation([failure], 'sheet', { ...options, firstNumber: 2 }), second);
});

test('数式として解釈される先頭文字を保護する', () => {
  for (const question of ['=1+1', '+1', '-2', '@SUM(1)', ' =1+1']) {
    const result = formatSayoConversation([{ ...turn, question }], 'sheet', options);
    assert.equal(result.split('\t')[2], `'${question}`);
  }
});

test('文は質問・回答・時刻・状態・回数・カードを含み、内部の値は書き出さない', () => {
  const secret = 'test-secret-value';
  const withInternalValues = {
    ...turn, sessionKey: secret, cookie: secret, sid: secret, ip: secret, requestId: secret,
    articles: turn.articles.map((article) => ({ ...article, internalToken: secret })),
  };
  const text = formatSayoConversation([withInternalValues], 'text', { ...options, firstNumber: 3 });
  assert.ok(text.includes('2026-12-13 00:03（日本時間）\n――― 3 ―――'));
  assert.ok(text.includes(`質問（2026-12-13 00:01）：${turn.question}`));
  assert.ok(text.includes(`status：ok　ネタバレ：なし　残り：29\n回答：${turn.reply}`));
  assert.match(text, /記事カード：リング　ID 12　https?:\/\//);
  assert.ok(!text.includes(secret));
  assert.ok(!formatSayoConversation([withInternalValues], 'sheet', options).includes(secret));
});

test('未開示の回答は両形式で案内だけをコピーし、開示した回答は本文をコピーする', () => {
  const hidden = { ...turn, spoiler: true, hidden: true, reply: '未開示の本文' };
  for (const format of ['sheet', 'text'] as const) {
    const before = formatSayoConversation([hidden], format, options);
    assert.ok(before.includes(options.hiddenReply));
    assert.ok(!before.includes(hidden.reply));
    const after = formatSayoConversation([{ ...hidden, hidden: false }], format, options);
    assert.ok(after.includes(hidden.reply));
  }
});
