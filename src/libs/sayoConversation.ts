import { SITE_URL } from '@/libs/buildPostDetailFromWp/constants';
import type { SayoConversationTurn } from '@/types/sayo';

export type SayoConversationFormat = 'sheet' | 'text';

const japanTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Tokyo', dateStyle: 'short', timeStyle: 'short',
});

/** 会話の日時を日本時間の「YYYY-MM-DD HH:mm」にそろえる */
export const formatSayoConversationTime = (time: number): string => japanTime.format(time);

/** 履歴とコピーで同じ回答を使い、未開示のネタバレは案内だけにする */
export const visibleSayoReply = (turn: SayoConversationTurn, hiddenReply: string): string =>
  turn.hidden ? hiddenReply : turn.reply;

/** シートで数式になり得る文字を保護し、改行・タブ・引用符を含むセルを引用する */
const sheetCell = (value: string): string => {
  const safe = /^[\s\uFEFF]*[=+\-@]/u.test(value) ? `'${value}` : value;
  return /[\t\r\n"]/u.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** 正規化済みの記事パスを、貼り付け先からも開けるURLにする */
const articleUrl = (href: string): string => `${new URL(SITE_URL).origin}${href}`;

type SayoConversationCopyOptions = {
  hiddenReply: string;
  exportedAt: number;
  /** 1件だけコピーしても画面と同じ往復番号になるよう、最初の番号を指定できる */
  firstNumber?: number;
};

/** 履歴に表示する往復から、見出しなしのシート用10列または読みやすい文を組み立てる */
export const formatSayoConversation = (
  turns: readonly SayoConversationTurn[],
  format: SayoConversationFormat,
  { hiddenReply, exportedAt, firstNumber = 1 }: SayoConversationCopyOptions,
): string => {
  const rows = turns.map((turn, index) => {
    const time = formatSayoConversationTime(turn.sentAt);
    const number = firstNumber + index;
    const spoiler = turn.spoiler ? 'あり' : 'なし';
    const reply = visibleSayoReply(turn, hiddenReply);
    const cards = turn.articles;
    if (format === 'sheet') {
      return [
        time, String(number), turn.question, turn.status, spoiler, String(turn.remaining), reply,
        cards.map((article) => article.id).join('｜'),
        cards.map((article) => article.title).join('｜'),
        cards.map((article) => articleUrl(article.href)).join('｜'),
      ].map(sheetCell).join('\t');
    }
    return [
      `――― ${number} ―――`,
      `質問（${time}）：${turn.question}`,
      `status：${turn.status}　ネタバレ：${spoiler}　残り：${turn.remaining}`,
      `回答：${reply}`,
      ...cards.map((article) => `記事カード：${article.title}　ID ${article.id}　${articleUrl(article.href)}`),
    ].join('\n');
  });
  if (format === 'sheet' || rows.length === 0) return rows.join('\n');
  return [`サヨとの会話（画面の写し）　書き出し：${formatSayoConversationTime(exportedAt)}（日本時間）`, ...rows].join('\n');
};
