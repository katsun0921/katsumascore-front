import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { useLocale } from '@/i18n/provider';
import { blocksCountedActions, SayoContext } from '@/components/features/sayo/useSayo';
import type { SayoBlockReason, SayoContextValue, SayoSummaryCache, SayoModalState, SayoNovelState, SayoSearchState } from '@/components/features/sayo/useSayo';
import { SayoSummaryModal } from '@/components/features/sayo/SayoSummaryModal';
import { SayoNovelStage } from '@/components/features/sayo/SayoNovelStage';
import { SayoConsentModal } from '@/components/features/sayo/SayoConsentModal';
import { useSayoConsent } from '@/components/features/sayo/useSayoConsent';
import { sayoFailureStatus } from '@/libs/sayoChatError';
import type { SayoFailureStatus } from '@/libs/sayoChatError';
import type { SayoClient, SayoConsentScreenProps, SayoConversationTurn, SayoSummary } from '@/types/sayo';
import { defaultChips } from './SayoProvider.config';
import styles from './SayoProvider.module.scss';

/** Storybook・確認用：最初から開いておく状態 */
export type SayoInitialState = {
  summaryId?: number;
  ids?: number[];
  /** summaryId の要約からノベル画面を開く */
  novel?: boolean;
  /** 候補ボタンを押した状態で開く */
  searchChip?: string;
};

/** 探す操作の失敗ごとの案内。ここにないものは error */
const SEARCH_FAILURE: Partial<Record<SayoFailureStatus, SayoSearchState['failure']>> = {
  limit_user: 'limit',
  limit_global: 'closed',
  disabled: 'stopped',
};

let activeSayoProviders = 0;

export type SayoProviderProps = {
  /** 取得関数のまとめ。本番は libs/api の実装、Storybook は架空実装 */
  client: SayoClient;
  /** 候補ボタンの文言（気分タグで探す）。省略時は既定の4件 */
  chips?: string[];
  /** リストページのカテゴリ（例：映画）。TOPは未指定 */
  category?: string;
  /**
   * true で LLM を使う操作（自由入力・質問）だけ止め、既定の案内を出す。本番は環境変数 NEXT_PUBLIC_SAYO_PAUSED（SayoRoot が渡す）。
   * 表示する・しないは、このコンポーネントを描くかどうかで決まる（SayoRoot）
   */
  paused?: boolean;
  /** 残り回数の初期値（/session の remaining） */
  initialRemaining?: number;
  initial?: SayoInitialState;
  /**
   * はじめて使う人に出す利用規約の同意画面。既定は SayoConsentModal（<details> で折りたたむ）。
   * <dialog> のパターンにするときは SayoConsentDialog を渡す
   */
  ConsentScreen?: ComponentType<SayoConsentScreenProps>;
  /** ページ本体を別に描く SayoRoot にサヨの状態を渡す */
  onContextChange?: (value: SayoContextValue | null) => void;
  children?: ReactNode;
};

/**
 * サヨのUI全体の状態を持つ。参加を確認し、モーダルとノベル画面を描く。
 * 参加済みで利用規約に未同意の場合は、要約・探す操作の前に同意画面を出し、同意してから続ける。
 * docs/develop/sayo_chat_spec.md §4・§7
 */
export const SayoProvider = ({ client, chips = defaultChips, category, paused = false, initialRemaining = 30, initial, ConsentScreen = SayoConsentModal, onContextChange, children }: SayoProviderProps) => {
  const locale = useLocale();
  const [remaining, setRemaining] = useState(initialRemaining);
  const [health, setHealth] = useState<boolean | null>(null);
  // ai-chat が 503 disabled を返したか。返したら、画面を開き直すまで回数を数える操作をすべて止める
  const [stopped, setStopped] = useState(false);
  // 参加済みか（GET /session）。null は確認前。確認が終わるまでサヨのUIは出さない
  const [joined, setJoined] = useState<boolean | null>(null);
  const [modal, setModal] = useState<SayoModalState | null>(null);
  const [novel, setNovel] = useState<SayoNovelState | null>(null);
  const [conversation, setConversation] = useState<SayoConversationTurn[]>([]);
  const trigger = useRef<HTMLElement | null>(null);
  const summaries = useRef(new Map<number, SayoSummary>());
  const summaryGeneration = useRef(0);
  const summaryCache = useMemo<SayoSummaryCache>(() => ({
    get: (id) => summaries.current.get(id),
    generation: () => summaryGeneration.current,
    set: (s, generation) => { if (generation === summaryGeneration.current) summaries.current.set(s.articleId, s); },
  }), []);
  const initialized = useRef(false);
  const consent = useSayoConsent();
  // 同意画面を出している間、同意のあとに続ける操作（要約を開く・探す）。null なら同意画面は出さない
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  /**
   * 利用規約に同意済みなら action をすぐ実行し、未同意なら同意画面を出して、同意のあとに実行する。
   * 同意する前は、要約・候補の取得（利用回数に数える通信）を始めない
   */
  const withConsent = useCallback((action: () => void) => {
    if (consent.agreed) { action(); return; }
    setPendingAction(() => action);
  }, [consent.agreed]);

  const agreeConsent = useCallback(() => {
    setPendingAction(null);
    if (!joined || !pendingAction) return;
    consent.agree();
    pendingAction();
  }, [consent, joined, pendingAction]);

  const cancelConsent = useCallback(() => {
    setPendingAction(null);
    trigger.current?.focus();
  }, []);

  // 参加確認はマウント後に行う（CSR）。ja 以外では ai-chat へ通信しない。回数は数えない。
  // 失敗（通信・503）も、理由を区別せず参加していない扱いにする
  useEffect(() => {
    if (locale !== 'ja') return undefined;
    let alive = true;
    client.getSession()
      .then((s) => {
        if (!alive) return;
        setJoined(s.joined);
        if (s.joined) setRemaining(s.remaining);
      })
      .catch(() => { if (alive) setJoined(false); });
    return () => { alive = false; };
  }, [client, locale]);

  const markSessionExpired = useCallback(() => {
    setJoined(false);
    setPendingAction(null);
  }, []);

  const reportFailure = useCallback((failure: SayoFailureStatus) => {
    if (failure === 'session_expired') markSessionExpired();
    if (failure === 'limit_user') setRemaining(0);
    // サイト全体の上限は、受付終了と同じく LLM を使う操作だけ止める
    if (failure === 'limit_global') setHealth(false);
    if (failure === 'disabled') setStopped(true);
  }, [markSessionExpired]);

  const handleRequestError = useCallback((e: unknown): SayoFailureStatus => {
    const failure = sayoFailureStatus(e);
    reportFailure(failure);
    return failure;
  }, [reportFailure]);

  // 参加確認が終わるまでは出さない（出してから消すとちらつくため）
  const visible = locale === 'ja' && joined !== null;

  const block = useMemo<SayoBlockReason>(() => {
    // 参加していない間は、要約・候補・詳しく知りたい・会話のすべてを止める（通信しない）
    if (joined === false) return 'notJoined';
    if (stopped) return 'stopped';
    if (remaining <= 0) return 'limit';
    if (paused) return 'paused';
    if (health === false) return 'closed';
    return null;
  }, [joined, paused, stopped, health, remaining]);

  const ensureHealth = useCallback(async () => {
    if (health !== null) return health;
    try {
      const h = await client.getHealth();
      setHealth(h.enabled);
      return h.enabled;
    } catch {
      // 確かめられないときは止めない（上限の最終判定は ai-chat 本体）
      return true;
    }
  }, [client, health]);

  const openSummary = useCallback((id: number, ids: number[], el?: HTMLElement | null) => {
    if (!joined || blocksCountedActions(block)) return;
    trigger.current = el ?? null;
    withConsent(() => {
      const list = ids.includes(id) ? ids : [id, ...ids];
      setConversation([]);
      setNovel(null);
      setModal({ kind: 'summary', ids: list, index: list.indexOf(id), search: null });
    });
  }, [joined, block, withConsent]);

  const runSearch = useCallback(async (search: SayoSearchState) => {
    const update = (patch: Partial<SayoSearchState>) => setModal((m) => (
      m?.kind === 'search' && m.search === search ? { kind: 'search', search: { ...search, ...patch } } : m
    ));
    // 参加していないときは通信しない（ボタンは無効だが、呼び出されても送らない）
    if (!joined) return;
    // 残り0回では、候補ボタンも新しく探さない（要約・候補も1日の利用回数に数えるため）
    if (remaining <= 0) { update({ failure: 'limit' }); return; }
    // 停止中（503 disabled を受け取ったあと）は、候補ボタンでも送らない
    if (stopped) { update({ failure: 'stopped' }); return; }
    if (search.kind === 'free' && !(await ensureHealth())) { update({ failure: 'closed' }); return; }
    try {
      const sentAt = Date.now();
      const result = search.kind === 'chip'
        ? await client.searchByMood({ label: search.query }, search.category)
        : await client.searchFree(search.query);
      if (result.remaining !== undefined) setRemaining(result.remaining);
      update({ result, answerInfo: { sentAt, remaining: result.remaining ?? remaining } });
    } catch (e) {
      update({ failure: SEARCH_FAILURE[handleRequestError(e)] ?? 'error' });
    }
  }, [client, ensureHealth, handleRequestError, joined, remaining, stopped]);

  const openSearch = useCallback((query: string, kind: 'chip' | 'free', el?: HTMLElement | null) => {
    if (!joined) return;
    if (el !== undefined) trigger.current = el;
    withConsent(() => {
      // 自由入力はすべての記事から探すので、カテゴリを付けない（見出しの「〜の記事から」と検索範囲を揃える）
      const search: SayoSearchState = { query, kind, category: kind === 'chip' ? category : undefined, result: null };
      setConversation([]);
      setNovel(null);
      setModal({ kind: 'search', search });
      void runSearch(search);
    });
  }, [category, joined, runSearch, withConsent]);

  const showSummaryInSearch = useCallback((id: number) => {
    if (stopped) return;
    setModal((m) => {
      if (!m || m.kind !== 'search' || !m.search.result) return m;
      const ids = m.search.result.articles.map((a) => a.id);
      return { kind: 'summary', ids, index: Math.max(0, ids.indexOf(id)), search: m.search };
    });
  }, [stopped]);

  const revealSearch = useCallback(() => {
    setModal((m) => (m && m.kind === 'search' ? { kind: 'search', search: { ...m.search, revealed: true } } : m));
  }, []);

  const backToSearch = useCallback(() => {
    setModal((m) => (m && m.kind === 'summary' && m.search ? { kind: 'search', search: m.search } : m));
  }, []);

  const step = useCallback((delta: number) => {
    if (stopped) return;
    setModal((m) => {
      if (!m || m.kind !== 'summary') return m;
      const index = m.index + delta;
      if (index < 0 || index >= m.ids.length) return m;
      return { ...m, index };
    });
  }, [stopped]);

  const openNovel = useCallback(() => {
    if (!modal || stopped) return;
    if (modal.kind === 'summary') setNovel({ kind: 'post', id: modal.ids[modal.index], search: modal.search });
    else setNovel({ kind: 'search', search: modal.search });
  }, [modal, stopped]);

  const talkAbout = useCallback((id: number) => {
    setNovel((n) => (n ? { kind: 'post', id, search: n.search } : n));
  }, []);

  const closeAll = useCallback(() => {
    setConversation([]);
    summaries.current.clear();
    summaryGeneration.current += 1;
    setModal(null);
    setNovel(null);
    trigger.current?.focus();
  }, []);

  const backFromNovel = useCallback(() => {
    if (!novel) return;
    if (!joined) { closeAll(); return; }
    if (novel.kind === 'search') {
      setModal({ kind: 'search', search: novel.search });
    } else {
      const ids = novel.search?.result?.articles.map((a) => a.id) ?? (modal && modal.kind === 'summary' ? modal.ids : []);
      const list = ids.includes(novel.id) ? ids : [...ids, novel.id];
      setModal({ kind: 'summary', ids: list, index: list.indexOf(novel.id), search: novel.search });
    }
    setNovel(null);
  }, [closeAll, joined, modal, novel]);

  const showSummaryModal = visible && joined === true && modal !== null && novel === null;
  const showNovel = visible && novel !== null;
  const showConsent = visible && joined === true && pendingAction !== null;
  const overlayOpen = showSummaryModal || showNovel || showConsent;

  // 表示しているモーダルがある間だけ、後ろのページをスクロールさせない
  useEffect(() => {
    if (!overlayOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [overlayOpen]);

  // 確認用の初期状態（表示できると分かってから一度だけ）
  useEffect(() => {
    if (!visible || !joined || !initial || initialized.current) return undefined;
    // 非同期にして、エフェクト内で同期的に setState しない（StrictModeの再実行でも一度だけ動くよう、実行時にフラグを立てる）
    const id = setTimeout(() => {
      initialized.current = true;
      if (initial.searchChip) { openSearch(initial.searchChip, 'chip'); return; }
      if (initial.summaryId === undefined) return;
      const ids = initial.ids ?? [initial.summaryId];
      setModal({ kind: 'summary', ids, index: Math.max(0, ids.indexOf(initial.summaryId)), search: null });
      if (initial.novel) setNovel({ kind: 'post', id: initial.summaryId, search: null });
    }, 0);
    return () => clearTimeout(id);
  }, [visible, joined, initial, openSearch]);

  const value = useMemo<SayoContextValue>(() => ({
    client, summaryCache, visible, chips, category, remaining, setRemaining, block, markSessionExpired, handleRequestError, reportFailure, ensureHealth,
    modal, novel, conversation, setConversation, openSummary, openSearch, showSummaryInSearch, backToSearch, revealSearch, step, openNovel, backFromNovel, closeAll, talkAbout,
  }), [client, summaryCache, visible, chips, category, remaining, block, markSessionExpired, handleRequestError, reportFailure, ensureHealth, modal, novel, conversation, openSummary, openSearch, showSummaryInSearch, backToSearch, revealSearch, step, openNovel, backFromNovel, closeAll, talkAbout]);

  // ページ本体にもサヨのスタイルを適用し、最後の Provider が外れたときに解除する。
  useLayoutEffect(() => {
    const { classList } = document.documentElement;
    activeSayoProviders += 1;
    classList.add(styles.scope);
    return () => {
      activeSayoProviders -= 1;
      if (activeSayoProviders === 0) classList.remove(styles.scope);
    };
  }, []);

  // 遅延読み込みの外にあるページ本体にも、描画と同じ状態を渡す。
  useLayoutEffect(() => { onContextChange?.(value); }, [onContextChange, value]);
  useLayoutEffect(() => () => onContextChange?.(null), [onContextChange]);

  return (
    <SayoContext.Provider value={value}>
      {children}
      {showSummaryModal && <SayoSummaryModal />}
      {showNovel && <SayoNovelStage />}
      {showConsent && <ConsentScreen onAgree={agreeConsent} onCancel={cancelConsent} />}
    </SayoContext.Provider>
  );
};
