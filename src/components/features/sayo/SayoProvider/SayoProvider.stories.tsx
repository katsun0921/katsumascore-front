import type { Meta, StoryObj } from '@storybook/react-vite';
import { SayoStoryFrame } from '@/components/features/sayo/mocks/SayoStoryFrame';
import { SAYO_CONSENT_KEY, resetSayoConsentMemory, saveSayoConsent } from '@/libs/sayoConsent';
import { expect, userEvent } from 'storybook/test';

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

/** WordPress の停止フラグ ON：候補ボタン・要約は使え、自由入力の代わりに案内 */
export const Paused: Story = {
  args: { options: { status: { paused: true, message: '今月の会話の上限に達したため、サヨはお休み中です。12月1日から再開します。', resumeAt: '2026-12-01T00:00:00+09:00' } } },
};

/** 今日の回数を使い切った */
export const LimitReached: Story = { args: { options: { remaining: 0 } } };

/** WordPress の表示フラグ OFF：サヨのUIは何も出ない（カードは通常どおり） */
export const Hidden: Story = { args: { options: { status: { visible: false } } } };

/** フラグの取得に失敗：出さない側に倒す */
export const StatusError: Story = { args: { options: { statusFails: true } } };
