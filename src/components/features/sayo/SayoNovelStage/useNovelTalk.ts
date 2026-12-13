import { useCallback, useEffect, useRef, useState } from 'react';
import { blocksCountedActions } from '@/components/features/sayo/useSayo';
import type { SayoContextValue, SayoNovelState } from '@/components/features/sayo/useSayo';
import { isSayoInputTooLong } from '@/libs/sayoInput';
import type { SayoFailureStatus } from '@/libs/sayoChatError';
import type { SayoArticle, SayoConversationTurn, SayoExpression, SayoMessageResult, SayoMessageStatus, SayoSearchResult } from '@/types/sayo';

export type NovelChoice = {
  label: string;
  /** 送る文。kind: 'mood' は候補ボタンの文言 */
  message: string;
  /** llm＝1回数える質問／mood＝気分タグで探し直す（数えない） */
  kind: 'llm' | 'mood';
};

export type NovelSystem = 'error' | 'session' | 'tooLong' | null;

export type NovelTexts = {
  failure: (status: SayoFailureStatus, system: NovelSystem) => string;
  openPost: (title: string, summary: string) => string;
  openSearch: (reply: string, category?: string) => string;
  choices: (title: string) => NovelChoice[];
  moodLabel: (chip: string) => string;
};

export type NovelTalk = {
  speaker: 'sayo' | 'user';
  text: string;
  thinking: boolean;
  spoilerHidden: boolean;
  spoiler: boolean;
  reveal: () => void;
  expression: SayoExpression;
  shelf: SayoArticle[];
  currentId?: number;
  title: string;
  choices: NovelChoice[];
  busy: boolean;
  system: NovelSystem;
  send: (choice: NovelChoice) => Promise<void>;
  retry: () => void;
};

type TurnResponse = Pick<SayoMessageResult, 'status' | 'articles' | 'spoiler' | 'remaining'>;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 返事の status ごとの扱い（switch を使わず表で引く） */
const SYSTEM_BY_STATUS: Partial<Record<SayoMessageStatus, NovelSystem>> = {
  error: 'error',
  invalid_avatar: 'error',
  session_expired: 'session',
  too_long: 'tooLong',
};

/** 画面全体の案内（上限・停止中・受付終了）が別に出るので、システムの表示を出さない失敗 */
const NOTICE_FAILURES: readonly SayoFailureStatus[] = ['limit_user', 'limit_global', 'disabled'];

/**
 * 取得の失敗を、システムの表示に直す。上限・停止中は SayoPausedNotice が案内するので表示しない
 * @param status 失敗の種類
 */
const systemOfFailure = (status: SayoFailureStatus): NovelSystem => (NOTICE_FAILURES.includes(status) ? null : SYSTEM_BY_STATUS[status] ?? 'error');

/**
 * ノベル画面の会話の状態と操作。作品の話は承認済み要約から始め、質問は /message（LLM）へ。
 * 探した結果の話は棚に作品を並べ、候補ボタンで探し直せる（LLMなし）。
 */
export const useNovelTalk = (sayo: SayoContextValue, novel: SayoNovelState, texts: NovelTexts): NovelTalk => {
  const { client, summaryCache, setRemaining, ensureHealth, category, chips, remaining, block, markSessionExpired, handleRequestError, reportFailure, conversation, setConversation } = sayo;
  const [speaker, setSpeaker] = useState<'sayo' | 'user'>('sayo');
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState(true);
  const [spoiler, setSpoiler] = useState(false);
  const [spoilerText, setSpoilerText] = useState<string | null>(null);
  // 「表示する」で開示する履歴の往復（現在伏せている回答の分だけ）
  const spoilerTurn = useRef<SayoConversationTurn | null>(null);
  const [expression, setExpression] = useState<SayoExpression>('recommend');
  const [shelf, setShelf] = useState<SayoArticle[]>([]);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [system, setSystem] = useState<NovelSystem>(null);
  const [last, setLast] = useState<NovelChoice | null>(null);
  const [searchQuery, setSearchQuery] = useState(novel.kind === 'search' ? novel.search.query : '');

  // サヨの返事・要約を表示した回数。送信を見送って表示を戻すとき、そのあいだに新しく表示されたもの（要約など）を上書きしないために比べる
  const shownRef = useRef(0);
  const sayoSays = useCallback((line: string, expr: SayoExpression) => {
    shownRef.current += 1;
    setSpeaker('sayo'); setThinking(false); setExpression(expr); setText(line);
  }, []);

  /** 結末に触れる返事を伏せて出す。履歴にも本文を出さず、「表示する」（reveal）でこの行だけ開示する */
  const sayoSaysSpoiler = useCallback((line: string, expr: SayoExpression) => {
    spoilerTurn.current = null;
    shownRef.current += 1;
    setSpeaker('sayo'); setThinking(false); setSpoiler(true); setSpoilerText(line); setExpression(expr); setText('');
  }, []);

  /** 探した結果を出す。結末に触れる結果（モーダルで開いていないもの）は伏せる */
  const saySearch = useCallback((result: SayoSearchResult, searchCategory?: string, revealed = false) => {
    const line = texts.openSearch(result.reply, searchCategory);
    if (result.spoiler && !revealed) sayoSaysSpoiler(line, 'secret');
    else sayoSays(line, result.articles.length ? 'recommend' : 'sorry');
    return line;
    // texts は描画ごとに作られるため依存に入れない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sayoSays, sayoSaysSpoiler]);

  const postId = novel.kind === 'post' ? novel.id : null;
  // 同じ作品に戻っても古い返事を捨てられるよう、作品が変わるたびに世代（epoch）を進めて比べる
  const epochRef = useRef(0);
  useEffect(() => { epochRef.current += 1; }, [postId]);
  // 画面を閉じたら、送信前（発言の表示・受付の確認を待っている間）の質問を取り消す。世代を進めて「古い」ことにする
  useEffect(() => () => { epochRef.current += 1; }, []);
  // 残り回数は取得の直前に読む（依存に入れると回数が変わるたびに読み直してしまう）
  const remainingRef = useRef(remaining);
  useEffect(() => { remainingRef.current = remaining; }, [remaining]);
  const blockRef = useRef(block);
  useEffect(() => { blockRef.current = block; }, [block]);

  // 作品が切り替わったら表示を考え中に戻す（エフェクト内で同期的に setState しないよう描画中に行う）
  const [prevPostId, setPrevPostId] = useState(postId);
  if (prevPostId !== postId) {
    setPrevPostId(postId);
    // 送信中だった古い作品の処理は結果を捨てるので、新しい作品では送れる状態に戻す
    if (postId !== null) { setThinking(true); setSpoiler(false); setSpoilerText(null); setSystem(null); setBusy(false); }
  }

  // 作品の話：承認済み要約から始める
  useEffect(() => {
    if (postId === null) return undefined;
    // モーダルで取得済みの要約があれば、取得し直さずに使う（利用回数を余分に減らさない）
    const cached = summaryCache.get(postId);
    if (cached) {
      const id = setTimeout(() => {
        setTitle(cached.article.title);
        setShelf([cached.article]);
        sayoSays(texts.openPost(cached.article.title, cached.summary), 'recommend');
      }, 0);
      return () => clearTimeout(id);
    }
    // 停止中・残り0回は、新しい要約を取りに行かない
    if (blocksCountedActions(blockRef.current) || remainingRef.current <= 0) {
      const id = setTimeout(() => { setThinking(false); setExpression('sorry'); setText(''); }, 0);
      return () => clearTimeout(id);
    }
    let alive = true;
    const generation = summaryCache.generation();
    client.getSummary(postId).then((s) => {
      // 画面を閉じた・作品を切り替えたあとでも、消費された回数は反映する
      if (s.remaining !== undefined) setRemaining(s.remaining);
      summaryCache.set(s, generation);
      if (!alive) return;
      setTitle(s.article.title);
      setShelf([s.article]);
      sayoSays(texts.openPost(s.article.title, s.summary), 'recommend');
    }).catch((e: unknown) => {
      const status = handleRequestError(e);
      if (!alive) return;
      setThinking(false); setExpression('sorry'); setSystem(systemOfFailure(status));
    });
    return () => { alive = false; };
    // texts は描画ごとに作られるため依存に入れない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, summaryCache, postId, sayoSays, handleRequestError]);

  // 探した結果の話：結果を棚に並べる
  useEffect(() => {
    if (novel.kind !== 'search' || !novel.search.result) return undefined;
    const { query, result, category: searchCategory, revealed, answerInfo } = novel.search;
    const first = conversation[0];
    const existing = first?.sentAt === answerInfo?.sentAt && first?.question === query ? first : undefined;
    const hidden = result.spoiler && !revealed && (existing?.hidden ?? true);
    const id = setTimeout(() => {
      setTitle(query);
      setShelf(result.articles);
      const reply = saySearch(result, searchCategory, !hidden);
      if (!answerInfo) return;
      // 入口の問いは同じ検索結果に戻っても一度だけ、履歴の最初に置く
      const turn = existing ?? {
        ...answerInfo, question: query, status: result.status, spoiler: result.spoiler,
        hidden, reply, articles: result.articles,
      };
      if (!existing) setConversation((turns) => [turn, ...turns]);
      if (existing?.hidden && !hidden) {
        setConversation((turns) => turns.map((item) => (item === existing ? { ...item, hidden: false } : item)));
      }
      if (hidden) spoilerTurn.current = turn;
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [novel.kind]);

  /** 利用者の発言を出して、考え中に切り替える。待つあいだに作品が変わったら false（以降の処理を止める） */
  const showUser = async (line: string, stale: () => boolean): Promise<boolean> => {
    setSystem(null); setSpoiler(false); setSpoilerText(null);
    setSpeaker('user'); setThinking(false); setText(line);
    await wait(400);
    if (stale()) return false;
    setSpeaker('sayo'); setThinking(true); setExpression('thinking');
    return true;
  };

  const applyMessage = (r: SayoMessageResult, current: SayoArticle | undefined): { response: TurnResponse; reply: string } => {
    if (r.remaining !== undefined) setRemaining(r.remaining);
    const { status } = r;
    if (status === 'ok' || status === 'no_match' || status === 'off_topic') {
      setShelf([...(current ? [current] : []), ...r.articles]);
      // 表情はサーバーが決める（画面では推測しない）。待ちの thinking だけ画面で決める
      if (r.spoiler) sayoSaysSpoiler(r.reply, r.expression);
      else sayoSays(r.reply, r.expression);
      return { response: r, reply: r.reply };
    }
    const system = systemOfFailure(status);
    setThinking(false); setExpression('sorry'); setText(''); setSystem(system);
    return { response: { status, remaining: r.remaining, spoiler: false, articles: [] }, reply: texts.failure(status, system) };
  };

  /** 選択肢・入力を1つ処理する。早期 return で分岐する */
  const runChoice = async (
    choice: NovelChoice,
    stale: () => boolean,
    restore: () => boolean,
    markSent: () => void,
    record: (result: TurnResponse, reply: string) => void,
  ) => {
    // 送る直前にも残り回数を確かめる（待つあいだに別の取得で0回になることがある）。表示を元に戻して止める
    if (remainingRef.current <= 0) { restore(); return; }
    if (choice.kind === 'mood') {
      markSent();
      const r = await client.searchByMood({ label: choice.message }, category);
      if (r.remaining !== undefined) setRemaining(r.remaining);
      if (stale()) return;
      setSearchQuery(choice.message); setTitle(choice.message); setShelf(r.articles);
      record(r, saySearch(r, category));
      return;
    }
    const open = await ensureHealth();
    // 受付の確認を待つあいだに作品を切り替えたなら、前の作品の質問は送らない（履歴からも消す）
    if (stale()) { restore(); return; }
    // 受付終了で送らなかった質問も、履歴から消して表示を戻す。受付終了はこれ以上できないので、表情は sorry にする（案内は受付終了の表示が出す）
    if (!open) { if (restore()) setExpression('sorry'); return; }
    // 受付の確認を待つあいだに残り0回になることがあるので、送る直前にもう一度確かめる
    if (remainingRef.current <= 0) { restore(); return; }
    if (postId === null) {
      markSent();
      const r = await client.searchFree(choice.message);
      if (r.remaining !== undefined) setRemaining(r.remaining);
      if (stale()) return;
      setShelf(r.articles);
      record(r, saySearch(r));
      return;
    }
    markSent();
    const r = await client.sendMessage({ message: choice.message, articleId: postId });
    // 作品を切り替えたあとでも、停止中と全体の上限は画面全体に反映する
    if (r.status === 'disabled' || r.status === 'limit_global' || r.status === 'limit_user') reportFailure(r.status);
    if (r.status === 'session_expired') {
      markSessionExpired();
      if (!stale()) { restore(); setSystem('session'); }
      return;
    }
    if (stale()) { if (r.remaining !== undefined) setRemaining(r.remaining); return; }
    const { response, reply } = applyMessage(r, shelf.find((a) => a.id === postId));
    record(response, reply);
  };

  const send = async (choice: NovelChoice) => {
    // 残り0回では、候補ボタンも含めて新しく取得しない。表示中の返答を消さないよう、何も変えずに戻る
    // 要約や返事を待っている間（thinking）も受け付けない。要約が届く前に質問を送ると、あとで表示が食い違う
    if (busy || thinking || remainingRef.current <= 0 || blocksCountedActions(sayo.block)) return;
    // 停止・受付終了の間は、LLM を使う質問を送らない（候補ボタンは送れる）
    if (choice.kind === 'llm' && sayo.block !== null) return;
    if (choice.kind === 'llm' && isSayoInputTooLong(choice.message)) { setSystem('tooLong'); return; }
    // 返事を待つあいだに作品が切り替わったら（A→B→A と戻った場合も）、その返事で画面を上書きしない。回数だけ反映する
    const startEpoch = epochRef.current;
    const stale = () => epochRef.current !== startEpoch;
    const before = { speaker, text, expression, thinking, spoiler, spoilerText };
    const shownAtStart = shownRef.current;
    let sentAt: number | undefined;
    const markSent = () => { sentAt = Date.now(); };
    const record = (result: TurnResponse, reply: string) => {
      if (sentAt === undefined) return;
      const turn: SayoConversationTurn = {
        sentAt, question: choice.message, status: result.status, spoiler: result.spoiler,
        hidden: result.spoiler, remaining: result.status === 'limit_user' ? 0 : result.remaining ?? remainingRef.current,
        reply, articles: result.articles,
      };
      spoilerTurn.current = turn.hidden ? turn : null;
      setConversation((turns) => [...turns, turn]);
    };
    // 見送って表示を戻すとき、作品が切り替わった・そのあいだに要約や返事が表示された場合は、新しい表示を残す
    /** 表示を戻せたら true（切り替わり・新しい表示があるときは戻さず false） */
    const restore = (): boolean => {
      if (stale() || shownRef.current !== shownAtStart) return false;
      setSpeaker(before.speaker); setThinking(before.thinking); setExpression(before.expression); setText(before.text);
      setSpoiler(before.spoiler); setSpoilerText(before.spoilerText);
      return true;
    };
    setBusy(true); setLast(choice);
    if (!(await showUser(choice.message, stale))) return;
    try {
      await runChoice(choice, stale, restore, markSent, record);
    } catch (e) {
      const status = handleRequestError(e);
      // 切り替え前の作品の失敗は、いまの作品に出さない
      if (stale()) return;
      if (status === 'session_expired') { restore(); setSystem('session'); return; }
      const notice = systemOfFailure(status);
      setThinking(false); setExpression('sorry'); setSystem(notice); setText('');
      record({ status, spoiler: false, articles: [] }, texts.failure(status, notice));
    } finally {
      // 切り替え後は busy を別の送信が持っているので触らない
      if (!stale()) setBusy(false);
    }
  };

  const reveal = () => {
    if (spoilerText === null) return;
    setText(spoilerText); setSpoilerText(null);
    const turn = spoilerTurn.current;
    if (turn?.reply === spoilerText) setConversation((turns) => turns.map((item) => (item === turn ? { ...item, hidden: false } : item)));
    spoilerTurn.current = null;
  };

  const choices: NovelChoice[] = postId !== null
    ? texts.choices(title)
    : chips.filter((c) => c !== searchQuery).map((c) => ({ label: texts.moodLabel(c), message: c, kind: 'mood' }));

  return {
    speaker, text, thinking, spoiler, spoilerHidden: spoilerText !== null, reveal, expression, shelf,
    currentId: postId ?? undefined, title, choices, busy: busy || thinking, system,
    send, retry: () => { if (last) void send(last); },
  };
};
