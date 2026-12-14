import type { Meta, StoryObj } from '@storybook/react-vite';
import { SayoPausedNotice } from './SayoPausedNotice';

const meta = {
  title: 'UI-Section/Sayo/SayoPausedNotice',
  component: SayoPausedNotice,
  parameters: { layout: 'padded' },
  args: { reason: 'paused' },
  decorators: [
    (Story) => (
      <div className='max-w-xl bg-[var(--color-sayo-paper)] p-4'>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SayoPausedNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 停止の環境変数（NEXT_PUBLIC_SAYO_PAUSED）がオン。要約・候補ボタンは使える */
export const Paused: Story = {};

/** 回数の上限 */
export const Limit: Story = { args: { reason: 'limit' } };

/** 参加していない（Cookie 無し・期限切れ・確認に失敗。理由は断定しない） */
export const NotJoined: Story = { args: { reason: 'notJoined' } };

/** ai-chat が受付終了（health の enabled: false） */
export const Closed: Story = { args: { reason: 'closed' } };

/** 暗い背景（入口・ノベル画面） */
export const Dark: Story = {
  args: { tone: 'dark' },
  decorators: [(Story) => <div className='bg-[var(--color-sayo-stage)] p-4'><Story /></div>],
};

/** 異常系：狭い幅（長い既定文の折り返し） */
export const Narrow: Story = {
  args: { reason: 'notJoined' },
  decorators: [(Story) => <div className='max-w-xs'><Story /></div>],
};

/** ai-chat が要約・候補も含めて停止中（「候補ボタンは使えます」と出さない） */
export const Stopped: Story = { args: { reason: 'stopped' } };
