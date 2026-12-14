import type { ReactNode } from 'react';
import type { Post } from '@/types/post';

export type HomeCardActionRenderer = (post: Post, group: Post[]) => ReactNode;

export type HomeCardScrollListProps = {
  title?: string;
  posts: Post[];
  seeAllHref?: string;
  icon?: 'star' | null;
  renderCardAction?: HomeCardActionRenderer;
};
