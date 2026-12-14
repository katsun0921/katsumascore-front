import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import { createSayoMockClient } from '@/components/features/sayo/mocks/sayoMockClient';
import { sayoMockChips } from '@/mocks/sayo';
import { SayoGate } from './SayoGate';

/** visible: false は、表示の環境変数がオフ（SayoProvider なし）のとき。joined: false でも、参加確認は終わっているので描く */
const Frame = ({ visible, sessionFails = false }: { visible: boolean; sessionFails?: boolean }) => {
  const client = useMemo(() => createSayoMockClient({ sessionFails }), [sessionFails]);
  const body = (
    <>
      <p>この下に、表示できるときだけ枠が出ます。</p>
      <SayoGate>
        <div className='mt-2 rounded-lg border border-[var(--color-sayo-amber)] p-4'>サヨを表示中</div>
      </SayoGate>
    </>
  );
  if (!visible) return body;
  return <SayoProvider client={client} chips={sayoMockChips.map((c) => c.label)}>{body}</SayoProvider>;
};

const meta = {
  title: 'Features/Sayo/SayoGate',
  component: Frame,
  parameters: { layout: 'padded' },
  args: { visible: true },
} satisfies Meta<typeof Frame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Visible: Story = {};

export const Hidden: Story = { args: { visible: false } };

/** 参加確認の失敗：参加していない扱いで描く（案内は中の部品が出す） */
export const SessionError: Story = { args: { sessionFails: true } };
