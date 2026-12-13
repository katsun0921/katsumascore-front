import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { useState } from 'react';
import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import type { SayoRootProps } from '@/components/features/sayo/SayoRoot';
import { createSayoMockClient } from '@/components/features/sayo/mocks/sayoMockClient';
// Storybookはビルド時の表示設定に依存せず、要素の実体をモックのProviderにつなぐ。
import { SayoCardAction } from '@/components/features/sayo/SayoCardAction/SayoCardAction';
import { SayoEntry } from '@/components/features/sayo/SayoEntry/SayoEntry';
import { SayoGate } from '@/components/features/sayo/SayoGate/SayoGate';
import {
  mockHeroData,
  mockRankingPosts,
  mockLatestPosts,
  mockAnimePosts,
  mockHighScorePosts,
  mockShortVideoPosts,
  mockRecommendBlocks,
  mockVodFinderItems,
  mockFeaturedItems,
  mockCuratedSeriesItems,
} from '@/components/ui-home/mocks/home';
import { sayoMockArticles } from '@/mocks/sayo';
import type { Post } from '@/types/post';
import { HomeTemplate } from './HomeTemplate';
import type { HomeTemplateSayoComponents } from './HomeTemplate.types';

const meta: Meta<typeof HomeTemplate> = {
  title: 'Templates/HomeTemplate',
  component: HomeTemplate,
  parameters: {
    layout: 'fullscreen',
  },
  args: { sayoComponents: null },
  argTypes: { sayoComponents: { table: { disable: true } } },
};

export default meta;
type Story = StoryObj<typeof meta>;

const defaultArgs = {
  hero: mockHeroData,
  rankingPosts: mockRankingPosts,
  latestPosts: mockLatestPosts,
  animeArchiveHref: '/anime',
  animePosts: mockAnimePosts,
  highScorePosts: mockHighScorePosts,
  nowShowingPosts: mockLatestPosts.slice(0, 4),
  nowShowingSeeAllHref: '/ja/now-showing',
  shortVideoPosts: mockShortVideoPosts,
  recommendBlocks: mockRecommendBlocks,
  vodFinderItems: mockVodFinderItems,
  featuredItems: mockFeaturedItems,
  curatedCollections: [
    {
      kind: 'posts' as const,
      label: '泣けるアニメ映画',
      description: '観終わったあと、しばらく動けなくなる作品を集めた。',
      seeAllHref: null,
      posts: mockLatestPosts.slice(0, 5),
    },
    {
      kind: 'series' as const,
      label: 'いま追うべきシリーズ',
      description: '',
      seeAllHref: null,
      items: mockCuratedSeriesItems,
    },
  ],
  theaterReleaseHighlight: {
    href: '/theater-release/theater-release-2026-08-02',
    articleTitle: '今週公開の映画まとめ（2026年8月第1週）',
    works: [
      { title: 'ゴースト・オブ・ウエノ', meta: '8月8日(土)公開', href: 'https://example.com/', isExternal: true },
      { title: '真夏の方程式 リブート', meta: '8月8日(土)公開', href: '/ja/movie/midsummer-formula', isExternal: false },
    ],
  },
  vodReleaseHighlight: {
    href: '/vod-release/vod-release-2026-08-02',
    articleTitle: '今週配信開始のVOD作品まとめ（2026年8月第1週）',
    works: [
      { title: 'スター・ウォーズ：ビジョンズ／九人目のジェダイ', meta: 'Disney+', href: 'https://www.disneyplus.com/', isExternal: true },
      { title: 'ストレンジャー・シングス シーズン5', meta: 'Netflix', href: '/ja/drama/stranger-things-5', isExternal: false },
    ],
  },
};

/** 開発者ツールの設定に依存せず、Storyのマウントごとに参加済みの状態から始める。 */
const MockSayoRoot = ({ children }: SayoRootProps) => {
  const [client] = useState(() => createSayoMockClient());
  return <SayoProvider client={client}>{children}</SayoProvider>;
};

const mockSayoComponents = {
  Root: MockSayoRoot,
  Gate: SayoGate,
  Entry: SayoEntry,
  CardAction: SayoCardAction,
} satisfies HomeTemplateSayoComponents;

const sayoPosts: Post[] = sayoMockArticles.map((article) => ({
  id: String(article.id),
  slug: article.href,
  title: article.title,
  excerpt: '',
  image: article.image,
  publishedAt: '2026-10-20',
  category: article.category,
  score: article.score,
}));

export const Default: Story = {
  args: defaultArgs,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: /ホームヒーロー|home hero/i })).toBeInTheDocument();
    await expect(canvas.queryByRole('region', { name: '何を観ようか迷ったら' })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /要約/ })).not.toBeInTheDocument();
  },
};

/** サヨの入口と要約ボタンを、実際のTOPの配置で確認する。 */
export const WithSayo: Story = {
  globals: { locale: 'ja' },
  args: {
    ...defaultArgs,
    rankingPosts: sayoPosts,
    latestPosts: sayoPosts,
    animePosts: sayoPosts.filter(({ category }) => category === 'アニメ'),
    highScorePosts: sayoPosts,
    nowShowingPosts: sayoPosts.slice(0, 3),
    curatedCollections: [{ ...defaultArgs.curatedCollections[0], kind: 'posts', posts: sayoPosts }],
    recommendBlocks: defaultArgs.recommendBlocks.map((block) => ({ ...block, posts: sayoPosts })),
  },
  render: (args) => <HomeTemplate {...args} sayoComponents={mockSayoComponents} />,
  play: async ({ canvas }) => {
    const hero = canvas.getByRole('region', { name: 'ホームヒーローセクション' });
    const entry = await canvas.findByRole('region', { name: '何を観ようか迷ったら' });
    await expect(hero.nextElementSibling).toContainElement(entry);
    const summaries = await canvas.findAllByRole('button', { name: /霧の灯台守.*要約/ });
    await expect(summaries[0]).toBeEnabled();
  },
};

export const MinimalData: Story = {
  args: {
    ...defaultArgs,
    rankingPosts: mockRankingPosts.slice(0, 3),
    latestPosts: mockLatestPosts.slice(0, 2),
    animePosts: mockAnimePosts.slice(0, 2),
    recommendBlocks: mockRecommendBlocks.slice(0, 1),
    vodFinderItems: mockVodFinderItems.slice(0, 2),
    featuredItems: mockFeaturedItems.slice(0, 1),
  },
};

export const NoImages: Story = {
  args: {
    ...defaultArgs,
    rankingPosts: mockRankingPosts.map((p) => ({ ...p, image: null })),
    latestPosts: mockLatestPosts.map((p) => ({ ...p, image: null })),
    animePosts: mockAnimePosts.map((p) => ({ ...p, image: null })),
    highScorePosts: mockHighScorePosts.map((p) => ({ ...p, image: null })),
  },
};

export const NoReleaseHighlight: Story = {
  args: {
    ...defaultArgs,
    theaterReleaseHighlight: undefined,
    vodReleaseHighlight: undefined,
  },
};

export const NoCuratedCollections: Story = {
  args: {
    ...defaultArgs,
    curatedCollections: [],
  },
};
