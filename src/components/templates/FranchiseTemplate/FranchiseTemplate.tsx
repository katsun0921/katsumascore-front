import { PageLayout } from '@/components/templates/PageLayout';
import { Breadcrumb } from '@/components/ui-parts/Breadcrumb';
import { useLocale } from '@/i18n/provider';
import { t } from '@/i18n/t';
import { messages } from './i18n';
import { FranchiseHero } from './FranchiseHero';
import { FranchiseHighlights } from './FranchiseHighlights';
import { FranchiseTimeline } from './FranchiseTimeline';
import { FranchiseScoreRanking } from './FranchiseScoreRanking';
import { FranchiseCTA } from './FranchiseCTA';
import { PostCardGrid } from '@/components/ui-section/PostCard';
import { groupFranchisePostsByType, rankFranchisePostsByScore } from '@/libs/franchisePosts';
import styles from './FranchiseTemplate.module.scss';
import postsStyles from './FranchisePosts.module.scss';
import type { Franchise } from '@/types/franchise';

type FranchiseTemplateProps = {
  franchise: Franchise;
  breadcrumbs: { label: string; href: string }[];
};

export const FranchiseTemplate = ({ franchise, breadcrumbs }: FranchiseTemplateProps) => {
  const locale = useLocale();
  const { groups: postGroups, ungrouped: ungroupedPosts } = groupFranchisePostsByType(franchise.posts);
  const typeLabels = {
    movie: t(messages, ['postType', 'movie'], locale),
    anime: t(messages, ['postType', 'anime'], locale),
    drama: t(messages, ['postType', 'drama'], locale),
  };

  return (
    <PageLayout>
      <FranchiseHero
        title={franchise.title}
        catchCopy={franchise.catchCopy}
        heroImage={franchise.heroImage}
      />

      <div data-component='FranchiseTemplate' className={styles.franchiseTemplate__inner}>
        <Breadcrumb items={breadcrumbs} />

        {(franchise.startYear || franchise.originalAuthor || franchise.productionCompany) && (
          <ul className={styles.franchiseTemplate__meta}>
            {franchise.startYear && (
              <li>
                {t(messages, ['meta', 'startYear'], locale)}: {franchise.startYear}
                {franchise.endYear ? `–${franchise.endYear}` : '–'}
              </li>
            )}
            {franchise.originalAuthor && (
              <li>
                {t(messages, ['meta', 'originalAuthor'], locale)}: {franchise.originalAuthor}
              </li>
            )}
            {franchise.productionCompany && (
              <li>
                {t(messages, ['meta', 'productionCompany'], locale)}: {franchise.productionCompany}
              </li>
            )}
          </ul>
        )}

        {franchise.description && (
          <section className={styles.franchiseTemplate__overview}>
            <h2 className={styles.franchiseTemplate__sectionHeading}>
              {t(messages, ['section', 'overview'], locale)}
            </h2>
            <p className={styles.franchiseTemplate__overviewText}>{franchise.description}</p>
          </section>
        )}

        <FranchiseHighlights
          highlights={franchise.highlights}
          heading={t(messages, ['section', 'highlights'], locale)}
        />

        {franchise.showTimeline && (
          <FranchiseTimeline
            timeline={franchise.timeline}
            heading={t(messages, ['section', 'timeline'], locale)}
          />
        )}

        <div id='franchise-posts'>
          {/* 作品一覧の見出しは、一覧（PostCardGrid）ではなくこの画面側で持つ */}
          {franchise.posts.length > 0 && (
            <section className={postsStyles.franchisePosts}>
              <h2 className={postsStyles.franchisePosts__heading}>{t(messages, ['section', 'posts'], locale)}</h2>
              {postGroups.map((group) => (
                <div key={group.type} className={postsStyles.franchisePosts__group}>
                  <h3 className={postsStyles.franchisePosts__subheading}>{typeLabels[group.type]}</h3>
                  <PostCardGrid posts={group.posts} columnNum={3} />
                </div>
              ))}
              {ungroupedPosts.length > 0 && (
                <div className={postsStyles.franchisePosts__group}>
                  <PostCardGrid posts={ungroupedPosts} columnNum={3} />
                </div>
              )}
            </section>
          )}
          {franchise.showScore && (
            <FranchiseScoreRanking
              posts={rankFranchisePostsByScore(franchise.posts)}
              heading={t(messages, ['section', 'scoreRanking'], locale)}
            />
          )}
        </div>

        <FranchiseCTA
          relatedLinks={franchise.relatedLinks}
          watchLabel={t(messages, ['cta', 'watch'], locale)}
          reviewLabel={t(messages, ['cta', 'review'], locale)}
          streamLabel={t(messages, ['cta', 'stream'], locale)}
          relatedLinksHeading={t(messages, ['section', 'relatedLinks'], locale)}
        />
      </div>
    </PageLayout>
  );
};
