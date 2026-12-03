import type { Post } from '@/types/post';
import styles from './FranchiseScoreRanking.module.scss';

type FranchiseScoreRankingProps = {
  /** スコアの高い順に並べた投稿（`rankFranchisePostsByScore` の結果） */
  posts: Post[];
  heading: string;
};

export const FranchiseScoreRanking = ({ posts, heading }: FranchiseScoreRankingProps) => {
  if (posts.length === 0) return null;
  return (
    <section data-component='FranchiseScoreRanking' className={styles.franchiseScoreRanking}>
      <h2 className={styles.franchiseScoreRanking__heading}>{heading}</h2>
      <ol className={styles.franchiseScoreRanking__list}>
        {posts.map((post, i) => (
          <li key={post.id} className={styles.franchiseScoreRanking__item}>
            <span className={styles.franchiseScoreRanking__rank}>{i + 1}</span>
            <span className={styles.franchiseScoreRanking__title}>{post.title}</span>
            <span className={styles.franchiseScoreRanking__score}>{post.score}</span>
          </li>
        ))}
      </ol>
    </section>
  );
};
