import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { SayoStoryFrame } from '@/components/features/sayo/mocks/SayoStoryFrame';
import { SAYO_CONSENT_KEY, resetSayoConsentMemory, saveSayoConsent } from '@/libs/sayoConsent';

/** 利用規約に同意済みにしてから描く（同意画面を挟まずに通しで確かめる） */
const agreed = async () => { saveSayoConsent(); return {}; };

/** 利用規約の同意を消してから描く（はじめて使う人の見え方） */
const firstUse = async () => {
  try { window.localStorage.removeItem(SAYO_CONSENT_KEY); } catch { /* 使えないブラウザでは何もしない */ }
  resetSayoConsentMemory();
  return {};
};

/**
 * サヨを TOP・リストに置いた全体の動き。架空の SayoClient で通しで操作できる。
 * カードの「要約」→ モーダル →「詳しく知りたい」→ ノベル画面。
 */
const meta = {
  title: 'Features/Sayo/SayoProvider',
  component: SayoStoryFrame,
  parameters: { layout: 'fullscreen' },
  args: { view: 'top' },
  // 既定は同意済み。はじめて使う人の見え方は FirstUse（ストーリーの loaders はメタのあとに動く）
  loaders: [agreed],
} satisfies Meta<typeof SayoStoryFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

/** TOP：入口とカードの「要約」 */
export const Top: Story = {};

/** はじめて使う人（<details> のパターン）：カードの「要約」や候補ボタンを押すと、先に利用規約の同意画面が出る。同意すると続きが開き、次からは出ない */
export const FirstUse: Story = { loaders: [firstUse] };

/** 参加済みでも、同意してから候補を探す */
export const ConsentBeforeSearch: Story = {
  ...FirstUse,
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: '怖すぎないホラー' }));
    const consent = within(await canvas.findByRole('dialog', { name: 'サヨを使う前に' }));
    const agree = consent.getByRole('button', { name: '同意して始める' });
    await expect(agree).toBeDisabled();
    await expect(canvas.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(consent.getByRole('checkbox'));
    await userEvent.click(agree);
    await expect(await canvas.findByRole('dialog', { name: '「怖すぎないホラー」' })).toBeInTheDocument();
  },
};

/** はじめて使う人（<dialog> のパターン）：規約を折りたたまず、ブラウザの <dialog> で出す */
export const FirstUseDialog: Story = { args: { consent: 'dialog' }, loaders: [firstUse] };

/** 同意を取り消したときに、同意画面を開いたボタンへ戻る */
export const DialogRestoresFocus: Story = {
  ...FirstUseDialog,
  play: async ({ canvas }) => {
    const trigger = await canvas.findByRole('button', { name: /霧の灯台守.*要約/ });
    await userEvent.click(trigger);
    await expect(await canvas.findByRole('checkbox')).toHaveFocus();
    await userEvent.click(canvas.getByRole('button', { name: '今はやめる' }));
    await expect(trigger).toHaveFocus();
  },
};

/** リスト（映画）：映画の記事の中から探す */
export const List: Story = { args: { view: 'list' } };

/** 停止の環境変数（NEXT_PUBLIC_SAYO_PAUSED）がオン：候補ボタン・要約は使え、自由入力の代わりに案内 */
export const Paused: Story = { args: { paused: true } };

/** 参加していない：入口の候補ボタンとカードの「要約」が無効。案内文を出し、通信しない */
export const NotJoined: Story = { args: { options: { joined: false } } };

/** 未参加・未同意では、同意画面より先に参加を案内する */
export const NotJoinedFirstUse: Story = {
  ...NotJoined,
  loaders: [firstUse],
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/参加URLを開いて/)).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: /霧の灯台守.*要約/ })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: '怖すぎないホラー' })).toBeDisabled();
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
  },
};

/** 参加確認に失敗：参加していない扱いで同じ表示 */
export const SessionError: Story = { args: { options: { sessionFails: true } } };

/** 会話中にセッションが切れたら、参加URLを案内し、次の取得を止める */
export const SessionExpired: Story = {
  args: { options: { forceMessageStatus: 'session_expired', delayMs: 0 } },
  play: async ({ canvas }) => {
    const summary = await canvas.findByRole('button', { name: /霧の灯台守.*要約/ });
    await userEvent.click(summary);
    await userEvent.click(await canvas.findByRole('button', { name: /詳しく知りたい/ }));
    const novel = within(await canvas.findByRole('dialog'));
    await expect(novel.getByRole('button', { name: '← 要約に戻る' })).toBeInTheDocument();
    await waitFor(() => expect(novel.queryByText(/少し考えています/)).not.toBeInTheDocument());
    const choice = await novel.findByRole('button', { name: '見どころをもう少し' });
    await userEvent.click(choice);
    await expect(await novel.findByRole('alert')).toHaveTextContent('参加URLをもう一度開いて');
    await expect(novel.queryByRole('button', { name: '見どころをもう少し' })).not.toBeInTheDocument();
    await expect(novel.queryByRole('textbox')).not.toBeInTheDocument();
    await expect(summary).toBeDisabled();
    await userEvent.click(novel.getByRole('button', { name: '← 一覧に戻る' }));
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: '怖すぎないホラー' })).toBeDisabled();
  },
};

/** 要約の取得でセッションが切れたら、モーダルを閉じて参加URLを案内する */
export const SummarySessionExpired: Story = {
  args: { options: { forceFetchFailure: 'session_expired', delayMs: 0 } },
  play: async ({ canvas }) => {
    const summary = await canvas.findByRole('button', { name: /霧の灯台守.*要約/ });
    await userEvent.click(summary);
    await expect(await canvas.findByText(/参加URLを開いて/)).toBeInTheDocument();
    await expect(summary).toBeDisabled();
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
  },
};

/** 要約の取得で残り0と分かったら、エラーではなく上限の案内を出し、次の取得を止める */
export const SummaryLimitReached: Story = {
  args: { options: { forceFetchFailure: 'limit_user', delayMs: 0 } },
  play: async ({ canvas }) => {
    const summary = await canvas.findByRole('button', { name: /霧の灯台守.*要約/ });
    await userEvent.click(summary);
    const modal = within(await canvas.findByRole('dialog'));
    await expect(await modal.findByText(/明日/)).toBeInTheDocument();
    await expect(modal.queryByRole('alert')).not.toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: '閉じる' }));
    await expect(summary).toBeDisabled();
    await userEvent.click(summary);
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
  },
};

/** 要約の取得が停止中なら、会話を止めている（paused）ときでも前後の要約を取りに行かない */
export const SummaryDisabledWhilePaused: Story = {
  args: { paused: true, options: { forceFetchFailure: 'disabled', delayMs: 0, onSummaryRequest: fn() } },
  play: async ({ args, canvas }) => {
    const card = await canvas.findByRole('button', { name: /真夜中の映写室.*要約/ });
    await expect(card).toBeEnabled();
    await userEvent.click(card);
    const modal = within(await canvas.findByRole('dialog'));
    await expect(await modal.findByText(/席を外しています/)).toBeInTheDocument();
    await expect(modal.queryByRole('alert')).not.toBeInTheDocument();
    const prev = modal.getByRole('button', { name: '前の作品' });
    const next = modal.getByRole('button', { name: '次の作品' });
    await expect(prev).toBeDisabled();
    await expect(next).toBeDisabled();

    await userEvent.click(next);
    await userEvent.keyboard('{ArrowRight}');
    await expect(args.options?.onSummaryRequest).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{ArrowLeft}');
    await expect(args.options?.onSummaryRequest).toHaveBeenCalledTimes(1);
    await expect(args.options?.onSummaryRequest).toHaveBeenCalledWith(1202);

    await expect(card).toBeDisabled();
    await expect(canvas.getByRole('button', { name: '怖すぎないホラー' })).toBeDisabled();
    await expect(canvas.queryByText(/このまま使えます/)).not.toBeInTheDocument();
  },
};

/** 候補の取得が停止中（disabled）なら、エラーではなく停止中の案内を出す（「候補ボタンは使えます」とは言わない） */
export const SearchDisabled: Story = {
  args: { options: { forceFetchFailure: 'disabled', delayMs: 0 } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: '怖すぎないホラー' }));
    const modal = within(await canvas.findByRole('dialog'));
    await waitFor(() => expect(modal.getByText(/席を外しています/)).toBeInTheDocument());
    await expect(modal.queryByText(/このまま使えます/)).not.toBeInTheDocument();
    await expect(modal.queryByRole('alert')).not.toBeInTheDocument();
    // 停止中と分かったら、ほかの気分でも探し直さない
    for (const name of ['泣ける作品', '少しずつ観たい', 'ワクワクしたい']) await expect(modal.getByRole('button', { name })).toBeDisabled();
  },
};

/** 会話で停止中（disabled）と分かったら、停止中の案内を出し、入力欄と選択肢を止める */
export const NovelDisabled: Story = {
  args: { options: { forceMessageStatus: 'disabled', delayMs: 0 } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: /霧の灯台守.*要約/ }));
    await userEvent.click(await canvas.findByRole('button', { name: /詳しく知りたい/ }));
    const novel = within(await canvas.findByRole('dialog'));
    await waitFor(() => expect(novel.queryByText(/少し考えています/)).not.toBeInTheDocument());
    await userEvent.click(await novel.findByRole('button', { name: '見どころをもう少し' }));
    await expect(await novel.findByText(/席を外しています/)).toBeInTheDocument();
    await expect(novel.queryByRole('button', { name: '見どころをもう少し' })).not.toBeInTheDocument();
    await expect(novel.queryByRole('textbox')).not.toBeInTheDocument();
    await expect(novel.queryByRole('alert')).not.toBeInTheDocument();
  },
};

/** 自由入力で結末に触れる返事が来たら、「表示する」を押すまで本文を伏せる */
export const SearchFreeSpoiler: Story = {
  args: { options: { delayMs: 0 } },
  play: async ({ canvas }) => {
    const input = await canvas.findByRole('textbox', { name: 'サヨに探してほしい作品' });
    await userEvent.type(input, '結末を教えて{Enter}');
    const modal = within(await canvas.findByRole('dialog'));
    await expect(await modal.findByText(/結末に触れる返事です/)).toBeInTheDocument();
    await expect(modal.queryByText(/灯台に残る道/)).not.toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: '表示する' }));
    await expect(await modal.findByText(/灯台に残る道/)).toBeInTheDocument();
  },
};

/** リスト：候補ボタンはカテゴリの記事から、自由入力はすべての記事から探すと書き分ける。結果の見出しも「すべての記事から」 */
export const ListFreeScope: Story = {
  args: { view: 'list', options: { delayMs: 0 } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/自由入力はすべての記事から探します/)).toBeInTheDocument();
    const input = canvas.getByRole('textbox', { name: 'サヨに探してほしい作品' });
    await userEvent.type(input, 'アニメ{Enter}');
    const modal = within(await canvas.findByRole('dialog'));
    await expect(await modal.findByText(/すべての記事から/)).toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: /詳しく知りたい/ }));

    const novel = within(await canvas.findByRole('dialog'));
    await expect(await novel.findByText('提灯坂の怪談帖')).toBeInTheDocument();
    const openLog = async () => {
      await userEvent.click(novel.getByRole('button', { name: /^履歴$/ }));
      return within(novel.getByRole('complementary', { name: 'これまでの会話' }));
    };
    const firstLog = await openLog();
    await expect(await firstLog.findByText(/すべての記事から選びました/)).toBeInTheDocument();
    await expect(firstLog.queryByText(/映画の記事から選びました/)).not.toBeInTheDocument();
    await userEvent.click(novel.getByRole('button', { name: '履歴を閉じる' }));

    await userEvent.click(novel.getByRole('button', { name: '「泣ける作品」で探す' }));
    await expect(await novel.findByText('さよならの温度')).toBeInTheDocument();
    const moodLog = await openLog();
    await expect(await moodLog.findByText(/映画の記事から選びました/)).toBeInTheDocument();
    await userEvent.click(novel.getByRole('button', { name: '履歴を閉じる' }));

    const novelInput = novel.getByRole('textbox', { name: 'サヨへのメッセージ' });
    await userEvent.type(novelInput, 'ドラマ{Enter}');
    await expect(await novel.findByText('星屑ランドリー')).toBeInTheDocument();
    const fullLog = await openLog();
    await expect(await fullLog.findByText(/ドラマ.*すべての記事から選びました/)).toBeInTheDocument();
    await userEvent.click(novel.getByRole('button', { name: '履歴を閉じる' }));
  },
};

/** 今日の回数を使い切った */
export const LimitReached: Story = { args: { options: { remaining: 0 } } };

/** LLM の停止設定がオンでも、残り0回なら要約・候補ボタンを止めて上限を案内する */
export const PausedAndLimitReached: Story = {
  args: { view: 'list', paused: true, options: { remaining: 0 } },
  play: async ({ canvas }) => {
    const entry = within(await canvas.findByRole('region', { name: '何を観ようか迷ったら' }));
    await expect(entry.getByText(/明日（日本時間0時）/)).toBeInTheDocument();
    await expect(entry.getByRole('button', { name: '怖すぎないホラー' })).toBeDisabled();
    await expect(entry.queryByRole('textbox')).not.toBeInTheDocument();
    for (const summary of canvas.getAllByRole('button', { name: /要約/ })) {
      await expect(summary).toBeDisabled();
    }
  },
};

/** 表示の環境変数がオフ（SayoRoot が SayoProvider を描かない）：サヨのUIは何も出ない（カードは通常どおり） */
export const Hidden: Story = {
  args: { enabled: false },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('最新レビュー')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /要約/ })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
  },
};
