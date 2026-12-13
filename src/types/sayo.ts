/**
 * サヨ（AI映画店主）UIの型。docs/develop/sayo_chat_spec.md
 * ai-chat・WordPress の応答は libs 側で zod 検証してからこの形にする。
 */

/** 立ち絵の表情。`thinking`（待ち表示）だけ画面で決め、それ以外は /message の `expression` を使う */
export type SayoExpression = 'default' | 'thinking' | 'recommend' | 'sorry' | 'secret';

/** ai-chat が返す表情（`MessageResponse.expression`）。`thinking` は含まない */
export type SayoReplyExpression = Exclude<SayoExpression, 'thinking'>;

/** サヨが示す記事（ai-chat の ArticleCard を正規化したもの） */
export type SayoArticle = {
  id: number;
  title: string;
  href: string;
  category: string;
  score?: number;
  image: string | null;
  vodLabel?: string;
  vodCheckedAt?: string;
  moodTags: string[];
};

/** 承認済み要約（POST /api/chat/articles/{id}/summary） */
export type SayoSummary = {
  articleId: number;
  lead: string;
  summary: string;
  recommendFor: string;
  moodTags: string[];
  article: SayoArticle;
  /** 取得後の残り回数。要約も1日の利用回数に数えるため、応答が返す（返さない実装では未指定） */
  remaining?: number;
};

/** 入口の候補ボタン（気分タグで探す。LLMなし） */
export type SayoMoodChip = {
  label: string;
};

/** 探した結果。source: 'tags'＝候補ボタン（LLMなし。成功ごとに1回数える）／'llm'＝自由入力 */
export type SayoSearchResult = {
  source: 'tags' | 'llm';
  status: SayoAnswerStatus;
  reply: string;
  articles: SayoArticle[];
  /** true なら結末に触れる返事。利用者が「表示する」を押すまで reply を伏せる（自由入力は /message の spoiler） */
  spoiler: boolean;
  remaining?: number;
};

/** ai-chat /message の status（schema/message の列挙に合わせる） */
export type SayoMessageStatus =
  | 'ok'
  | 'off_topic'
  | 'no_match'
  | 'too_long'
  | 'invalid_avatar'
  | 'limit_user'
  | 'limit_global'
  | 'session_expired'
  | 'disabled'
  | 'error';

/** 画面に回答を出せる status。検索結果でも使う */
export type SayoAnswerStatus = Extract<SayoMessageStatus, 'ok' | 'no_match' | 'off_topic'>;

/** 会話の返事（POST /api/chat/message） */
export type SayoMessageResult = {
  status: SayoMessageStatus;
  reply: string;
  articles: SayoArticle[];
  spoiler: boolean;
  /** 取得後の残り回数。失敗などで分からないときは未指定（いまの表示を変えない） */
  remaining?: number;
  /** サーバーが決めた表情。画面で推測しない */
  expression: SayoReplyExpression;
};

/** ノベル画面で表示した1往復。画面を開いている間だけメモリに持つ */
export type SayoConversationTurn = {
  sentAt: number;
  question: string;
  status: SayoMessageStatus;
  spoiler: boolean;
  hidden: boolean;
  remaining: number;
  reply: string;
  articles: SayoArticle[];
};

/**
 * 参加状態（GET /api/chat/session）。回数を数えず、書き込まない。
 * 参加していない理由（Cookie無し・期限切れ・改ざんなど）は区別しない
 */
export type SayoSession = { joined: false } | { joined: true; remaining: number };

/**
 * サヨの取得関数のまとめ。本番は libs/api の実装、Storybook は features/sayo/mocks の架空実装を渡す。
 * components から直接 fetch しないための境界。
 */
export type SayoClient = {
  getHealth: () => Promise<{ enabled: boolean }>;
  /** 参加済みかを確かめる。失敗（通信・503）は呼び出し側で「参加していない」として扱う */
  getSession: () => Promise<SayoSession>;
  /** 失敗時は SayoChatError（libs/sayoChatError）を投げる。searchByMood・searchFree も同じ */
  getSummary: (articleId: number) => Promise<SayoSummary>;
  searchByMood: (chip: SayoMoodChip, category?: string) => Promise<SayoSearchResult>;
  /** すべての記事から探す。ai-chat の /message にカテゴリの絞り込みが無いため、カテゴリは受け取らない */
  searchFree: (query: string) => Promise<SayoSearchResult>;
  /** 失敗も status で返す（投げない） */
  sendMessage: (req: { message: string; articleId?: number }) => Promise<SayoMessageResult>;
};

/**
 * はじめて使う人への利用規約の同意画面が受け取る props。
 * パターン（SayoConsentModal＝<details>／SayoConsentDialog＝<dialog>）が違っても同じ形にし、SayoProvider から差し替えられるようにする
 */
export type SayoConsentScreenProps = {
  /** チェックを入れて「同意して始める」を押したとき */
  onAgree: () => void;
  /** 「今はやめる」・✕・Esc・背景のクリック */
  onCancel: () => void;
};
