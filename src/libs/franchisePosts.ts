/**
 * フランチャイズ詳細ページの作品一覧を、表示用にまとめる（種別ごとの分類・スコア順）。
 */
import type { Post } from '@/types/post';
import type { PostType } from '@/libs/route';

/** 作品一覧で見出しを付けて分ける種別と、その並び順。 */
const FRANCHISE_POST_TYPES: PostType[] = ['movie', 'anime', 'drama'];

/** 種別ごとの作品のまとまり。 */
export type FranchisePostGroup = {
  type: PostType;
  posts: Post[];
};

/**
 * 投稿を種別（映画・アニメ・ドラマの順）ごとに分ける。
 *
 * @param posts — フランチャイズに属する投稿。
 * @returns `groups`: 1件以上ある種別だけのまとまり。`ungrouped`: 種別が無い、または上記以外の種別の投稿（元の並び順を保つ）。
 */
export const groupFranchisePostsByType = (
  posts: Post[],
): { groups: FranchisePostGroup[]; ungrouped: Post[] } => {
  const groups = FRANCHISE_POST_TYPES.flatMap((type) => {
    const filtered = posts.filter((p) => p.type === type);
    return filtered.length > 0 ? [{ type, posts: filtered }] : [];
  });
  const ungrouped = posts.filter((p) => !p.type || !FRANCHISE_POST_TYPES.includes(p.type));
  return { groups, ungrouped };
};

/**
 * スコア比較用に、スコアのある投稿だけをスコアの高い順に並べる。
 *
 * @param posts — フランチャイズに属する投稿。
 * @returns スコアのある投稿の新しい配列（降順）。スコアが無い投稿は含めない。
 */
export const rankFranchisePostsByScore = (posts: Post[]): Post[] =>
  posts.filter((p) => p.score !== undefined).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
