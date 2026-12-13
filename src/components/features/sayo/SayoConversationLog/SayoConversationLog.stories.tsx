import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { sayoMockArticles } from '@/mocks/sayo';
import type { SayoConversationTurn } from '@/types/sayo';
import { SayoConversationLog } from './SayoConversationLog';

const sample: SayoConversationTurn = {
  sentAt: Date.parse('2026-12-13T05:01:00Z'),
  question: '気軽に観られる作品を教えてください。',
  reply: 'こちらの作品はいかがですか。\n家でゆっくり楽しめます。',
  status: 'ok',
  spoiler: false,
  hidden: false,
  remaining: 29,
  articles: [sayoMockArticles[0]],
};
const hidden: SayoConversationTurn = {
  ...sample, spoiler: true, hidden: true, remaining: 28, question: '結末を教えてください。', reply: 'テスト用の結末です。',
};
const failure: SayoConversationTurn = {
  ...sample, status: 'error', remaining: 28, question: 'ほかにもありますか？', reply: '返事を受け取れませんでした。', articles: [],
};
const turns = (length: number) => Array.from({ length }, (_, index) => ({
  ...sample, sentAt: sample.sentAt + index * 60000, remaining: sample.remaining - index,
}));

const meta = {
  title: 'Features/Sayo/SayoConversationLog',
  component: SayoConversationLog,
  globals: { locale: 'ja' },
  parameters: { layout: 'fullscreen' },
  args: { turns: [sample], hiddenReply: '結末に触れる返事です。', onClose: fn() },
  decorators: [(Story) => <div className='sayoNovelStage'><Story /></div>],
} satisfies Meta<typeof SayoConversationLog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { turns: [] } };
export const LongTitle: Story = {
  args: { turns: [{ ...sample, articles: [{ ...sample.articles[0], title: 'とても長い題名の映画'.repeat(12) }] }] },
};
export const NoImage: Story = {
  args: { turns: [{ ...sample, articles: [{ ...sample.articles[0], image: null }] }] },
};
export const MixedData: Story = {
  args: { turns: [sample, hidden, failure] },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('radio', { name: 'シート用' })).toBeChecked();
    await userEvent.click(canvas.getByRole('radio', { name: /^文$/ }));
    await expect(canvas.getByRole('radio', { name: /^文$/ })).toBeChecked();
    await expect(canvas.getAllByRole('button', { name: 'この回答をコピー' })).toHaveLength(3);
    await expect(canvas.getByText('結末に触れる返事です。')).toBeInTheDocument();
    await expect(canvas.queryByText(hidden.reply)).not.toBeInTheDocument();
    await expect(canvas.getByText(failure.reply)).toBeInTheDocument();
  },
};
export const Dense: Story = { args: { turns: turns(10) } };
export const Extreme: Story = { args: { turns: turns(22) } };
