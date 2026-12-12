import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import { createSayoMockClient } from '@/components/features/sayo/mocks/sayoMockClient';
import type { SayoMockOptions } from '@/components/features/sayo/mocks/sayoMockClient';
import { sayoMockChips } from '@/mocks/sayo';
import { SayoEntry } from './SayoEntry';

/** paused は停止の環境変数、hidden は表示の環境変数がオフ（SayoProvider なし）のときと同じ */
const Frame = ({ options, category, paused = false, hidden = false }: { options?: SayoMockOptions; category?: string; paused?: boolean; hidden?: boolean }) => {
  const client = useMemo(() => createSayoMockClient(options), [options]);
  const entry = (
    <div className='bg-[var(--color-bg-dark)] p-4'>
      <SayoEntry />
    </div>
  );
  if (hidden) return entry;
  return (
    <SayoProvider client={client} chips={sayoMockChips.map((c) => c.label)} category={category} paused={paused} initialRemaining={options?.remaining}>
      {entry}
    </SayoProvider>
  );
};

const meta = {
  title: 'Features/Sayo/SayoEntry',
  component: Frame,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Frame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Top: Story = {};

export const List: Story = { args: { category: '映画' } };

export const Paused: Story = { args: { paused: true } };

/** 参加していない：候補ボタンも押せず、案内を出す */
export const NotJoined: Story = { args: { options: { joined: false } } };

/** 参加確認の失敗（通信・503）：参加していない扱いで同じ表示 */
export const SessionError: Story = { args: { options: { sessionFails: true } } };

export const LimitReached: Story = { args: { options: { remaining: 0 } } };

/** 表示の環境変数がオフ（SayoProvider なし）：何も描かない */
export const Hidden: Story = { args: { hidden: true } };
