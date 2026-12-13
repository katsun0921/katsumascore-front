import { createContext, useContext } from 'react';
import type { SayoFailureStatus } from '@/libs/sayoChatError';
import type { Dispatch, SetStateAction } from 'react';
import type { SayoClient, SayoConversationTurn, SayoSearchResult, SayoSummary } from '@/types/sayo';

/** 探した結果の状態（モーダル・ノベル画面で共有） */
export type SayoSearchState = {
  query: string;
  /** chip＝候補ボタン（気分タグ・LLMなし）／free＝自由入力（LLM） */
  kind: 'chip' | 'free';
  /** 絞り込んだカテゴリ。候補ボタンだけ。自由入力はすべての記事から探すので付けない */
  category?: string;
  result: SayoSearchResult | null;
  /** 入口の問いをノベル画面の履歴に引き継ぐために、検索の送信時刻と応答時の残りを控える */
  answerInfo?: { sentAt: number; remaining: number };
  /** 結末に触れる結果（result.spoiler）を、利用者が「表示する」で開いたか */
  revealed?: boolean;
  /** closed＝ai-chat が受付終了（LLMを使う操作だけ）／stopped＝停止中（要約・候補も）／limit＝残り0回／error＝取得に失敗 */
  failure?: 'closed' | 'stopped' | 'limit' | 'error';
};

/** モーダルの状態：作品の要約か、探した結果か */
export type SayoModalState =
  | { kind: 'summary'; ids: number[]; index: number; search: SayoSearchState | null }
  | { kind: 'search'; search: SayoSearchState };

/** ノベル画面の状態：作品の話か、探した結果の話か */
export type SayoNovelState =
  | { kind: 'post'; id: number; search: SayoSearchState | null }
  | { kind: 'search'; search: SayoSearchState };

/**
 * 操作を止めている理由。null なら送ってよい。
 * paused・closed は LLM を使う操作だけ止める。limit・notJoined・stopped は回数を数える操作すべて（要約・候補・詳しく知りたい・会話）を止める。
 * stopped は ai-chat が 503 disabled を返したとき。closed は health が受付終了、または 429 limit_global を返したとき
 */
export type SayoBlockReason = 'paused' | 'limit' | 'closed' | 'stopped' | 'notJoined' | null;

/**
 * 要約・候補・「詳しく知りたい」を含む、回数を数える操作すべてを止める理由か
 * @param block 止めている理由
 */
export const blocksCountedActions = (block: SayoBlockReason): boolean => block === 'limit' || block === 'notJoined' || block === 'stopped';

/**
 * 取得済みの要約の入れ物。モーダルとノベル画面で同じ要約を使い回し、二重に取得して利用回数を余分に減らさないための仕組み。
 * 画面をすべて閉じたら空にする（開き直したら、また1回数える）。
 * 閉じる前に始めた取得の応答で、空にした入れ物がよみがえらないよう、取得の前に世代（generation）を控え、
 * 入れるときに同じ世代のときだけ受け付ける
 */
export type SayoSummaryCache = {
  get: (id: number) => SayoSummary | undefined;
  /** 取得を始める前に呼ぶ。いまの世代を返す */
  generation: () => number;
  /** 取得した要約を入れる。generation が古い（閉じたあと）なら捨てる */
  set: (summary: SayoSummary, generation: number) => void;
};

export type SayoContextValue = {
  summaryCache: SayoSummaryCache;
  client: SayoClient;
  /** サヨのUIを出してよいか（ja・参加確認が終わった） */
  visible: boolean;
  /** 候補ボタンの文言 */
  chips: string[];
  /** リストページのカテゴリ（TOPは未指定） */
  category?: string;
  remaining: number;
  setRemaining: (n: number) => void;
  block: SayoBlockReason;
  /** 会話のセッションが切れたら、参加が必要な操作を止める */
  markSessionExpired: () => void;
  /** 要約・候補・自由入力の取得の失敗を状態に反映し（期限切れ・残り0）、失敗の種類を返す */
  handleRequestError: (e: unknown) => SayoFailureStatus;
  /** 失敗の種類を状態に反映する（期限切れ・残り0・停止中・全体の上限）。会話の status で失敗が分かったときに呼ぶ */
  reportFailure: (status: SayoFailureStatus) => void;
  /** 探した結果のネタバレを開く */
  revealSearch: () => void;
  /** ai-chat の受付状況を確かめる（LLMを使う直前に呼ぶ）。受付中なら true */
  ensureHealth: () => Promise<boolean>;
  modal: SayoModalState | null;
  novel: SayoNovelState | null;
  conversation: SayoConversationTurn[];
  setConversation: Dispatch<SetStateAction<SayoConversationTurn[]>>;
  openSummary: (id: number, ids: number[], trigger?: HTMLElement | null) => void;
  openSearch: (query: string, kind: 'chip' | 'free', trigger?: HTMLElement | null) => void;
  showSummaryInSearch: (id: number) => void;
  backToSearch: () => void;
  step: (delta: number) => void;
  openNovel: () => void;
  /** ノベル画面で話す作品を変える */
  talkAbout: (id: number) => void;
  backFromNovel: () => void;
  closeAll: () => void;
};

export const SayoContext = createContext<SayoContextValue | null>(null);

/** SayoProvider の中で使う。外で呼ぶと例外 */
export const useSayo = (): SayoContextValue => {
  const v = useContext(SayoContext);
  if (!v) throw new Error('useSayo must be used inside SayoProvider');
  return v;
};

/** SayoProvider の外でも呼べる版（外なら null）。カードのボタンなど、置く場所を選ばない部品で使う */
export const useSayoOptional = (): SayoContextValue | null => useContext(SayoContext);
