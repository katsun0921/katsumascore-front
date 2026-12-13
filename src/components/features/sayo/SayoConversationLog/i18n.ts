export const messages = {
  title: { ja: 'これまでの会話', en: 'Conversation' },
  close: { ja: '履歴を閉じる', en: 'Close conversation' },
  empty: { ja: 'まだ会話はありません。', en: 'No conversation yet.' },
  format: {
    label: { ja: 'コピーの形式', en: 'Copy format' },
    sheet: { ja: 'シート用', en: 'Spreadsheet' },
    text: { ja: '文', en: 'Plain text' },
  },
  copy: {
    all: { ja: '会話をすべてコピー', en: 'Copy entire conversation' },
    turn: { ja: 'この回答をコピー', en: 'Copy this reply' },
    caution: { ja: '質問に個人の情報（名前・連絡先など）を書いた場合は、貼る前に消してください。', en: 'Remove any personal information (such as your name or contact details) before pasting.' },
    done: { ja: 'コピーしました。', en: 'Copied.' },
    fallback: { ja: '選択したテキストを手動でコピーしてください。', en: 'Copy the selected text manually.' },
  },
  turn: {
    user: { ja: 'あなた', en: 'You' },
    sayo: { ja: 'サヨ', en: 'Sayo' },
    remaining: { ja: '残り', en: 'Remaining' },
    spoiler: { ja: 'ネタバレあり', en: 'Contains spoilers' },
  },
} as const;
