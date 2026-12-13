import type { ReactNode } from 'react';
import Link from 'next/link';
import { linkLocaleForHref } from '@/libs/nextLinkLocale';
import { PostCardContainer } from '@/components/ui-parts/PostCard/PostCardContainer';
import { PostCardMedia } from '@/components/ui-parts/PostCard/PostCardMedia';
import { PostCardBody } from '@/components/ui-parts/PostCard/PostCardBody';
import { PostCardRankBadge } from '@/components/ui-parts/PostCard/PostCardRankBadge';
import type { Post } from '@/types/post';

type Props = {
  post: Post;
  rank?: number;
  className?: string;
  highlightKeyword?: string;
  priority?: boolean;
  /** カードの右上に重ねる操作（例：サヨの「要約」ボタン）。リンクの「隣」に置く */
  action?: ReactNode;
};

export const PostCardImgLeft = ({ post, rank, className, highlightKeyword, priority, action }: Props) => (
  <PostCardContainer
    className={['relative [--post-card-image-width:max(120px,30%)]', className].filter(Boolean).join(' ')}
    dataComponent='PostCardImgLeft'
  >
    <Link
      href={post.slug}
      locale={linkLocaleForHref(post.slug)}
      className='relative grid grid-cols-[var(--post-card-image-width)_minmax(0,1fr)] items-stretch text-inherit'
    >
      {rank !== undefined && <PostCardRankBadge rank={rank} />}
      <PostCardMedia image={post.image} title={post.title} className='min-h-full' priority={priority} />
      <PostCardBody
        publishedAt={post.publishedAt}
        title={post.title}
        excerpt={post.excerpt}
        className='content-center min-h-full'
        highlightKeyword={highlightKeyword}
      />
    </Link>
    {action && (
      <div className='absolute top-2 right-[calc(100%-var(--post-card-image-width)+var(--space-8))] z-10 max-w-[calc(var(--post-card-image-width)-var(--space-16))]'>
        {action}
      </div>
    )}
  </PostCardContainer>
);
