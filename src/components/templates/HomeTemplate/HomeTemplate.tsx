import { HomeHero } from '@/components/features/HomeHero';
// TODO: ショート動画セクションは一時的に非表示（復活時はこのコメントアウトを解除する）
// import { HomeShorts } from '@/components/features/HomeShorts';
import { AdBanner } from '@/components/ui-section/AdBanner';
import { HomeRanking } from '@/components/ui-home/HomeRanking';
import { HomeCardScrollList } from '@/components/ui-home/HomeCardScrollList';
import type { HomeCardActionRenderer } from '@/components/ui-home/HomeCardScrollList';
import { HomeVodFinder } from '@/components/ui-home/HomeVodFinder';
import { HomeReleaseHighlight } from '@/components/ui-home/HomeReleaseHighlight';
import { HomeCuratedPosts } from '@/components/ui-home/HomeCuratedPosts';
import { HomeCuratedSeries } from '@/components/ui-home/HomeCuratedSeries';
import { HomeRecommend } from '@/components/ui-home/HomeRecommend';
import { VodLegend } from '@/components/ui-section/VodLegend';
import { HomeFeatured } from '@/components/ui-home/HomeFeatured';
import { PageLayout } from '@/components/templates/PageLayout';
import { SayoCardAction } from '@/components/features/sayo/SayoCardAction';
import { SayoEntry } from '@/components/features/sayo/SayoEntry';
import { SayoGate } from '@/components/features/sayo/SayoGate';
import { SayoRoot, canLoadSayo } from '@/components/features/sayo/SayoRoot';
import { useLocale } from '@/i18n/provider';
import { t } from '@/i18n/t';
import { messages } from './i18n';
import type { HomeTemplateProps, HomeTemplateSayoComponents } from './HomeTemplate.types';

const defaultSayoComponents = canLoadSayo ? {
  Root: SayoRoot,
  Gate: SayoGate,
  Entry: SayoEntry,
  CardAction: SayoCardAction,
} : null;

type Props = HomeTemplateProps & {
  sayoComponents?: HomeTemplateSayoComponents | null;
};

/**
 * DOM順はSPファースト。body（.homeTemplate__body）は SP / PC とも 1 列の縦積み。
 *
 * 表示順:
 *   Hero → サヨの入口（ja・表示オン） → 広告バナー（ja） → VOD バッジ凡例 → 劇場公開/VOD配信 最新情報 → 劇場公開中 → キュレーション枠 → Ranking → 最新レビュー
 *   → 注目のアニメ → 高評価 → Recommend → 特集 → VOD
 *
 * ※ ショート動画セクション（HomeShorts）は一時的に非表示中。
 *   最新レビューと注目のアニメの間のコメントアウトを解除すると復活する。
 */
export const HomeTemplate = ({
  hero,
  rankingPosts,
  latestPosts,
  latestSeeAllHref,
  animeArchiveHref,
  animePosts,
  highScorePosts,
  nowShowingPosts,
  nowShowingSeeAllHref,
  // shortVideoPosts, — ショート動画セクション一時非表示のため未使用
  recommendBlocks,
  vodFinderItems,
  featuredItems,
  curatedCollections,
  theaterReleaseHighlight,
  vodReleaseHighlight,
  sayoComponents = defaultSayoComponents,
}: Props) => {
  const locale = useLocale();
  const sayo = locale === 'ja' ? sayoComponents : null;
  const renderCardAction: HomeCardActionRenderer | undefined = sayo
    ? (post, group) => (
      <sayo.Gate>
        <sayo.CardAction articleId={Number(post.id)} title={post.title} groupIds={group.map((item) => Number(item.id))} />
      </sayo.Gate>
    )
    : undefined;

  const content = (
    <PageLayout>
    <div data-component='HomeTemplate' className='homeTemplate max-w-full min-w-0 overflow-x-hidden'>
      <HomeHero {...hero} />

      {sayo && (
        <sayo.Gate>
          <div className='mx-auto max-w-[var(--layout-width-content-max)] px-4 pt-6 md:px-8'>
            <sayo.Entry />
          </div>
        </sayo.Gate>
      )}

      {locale === 'ja' && (
        <div className='relative z-10 w-full px-4 pt-10 pb-6 md:px-8'>
          <AdBanner inline />
        </div>
      )}

      <div className='homeTemplate__body max-w-full min-w-0'>
        <section className='homeTemplate__section'>
          <VodLegend services={vodFinderItems.map((item) => item.vod)} badgeColor='light' />
        </section>

        {(theaterReleaseHighlight || vodReleaseHighlight) && (
          <section className='homeTemplate__section'>
            <HomeReleaseHighlight
              theaterTitle={t(messages, ['releaseHighlight', 'theaterTitle'], locale)}
              vodTitle={t(messages, ['releaseHighlight', 'vodTitle'], locale)}
              seeAllLabel={t(messages, ['releaseHighlight', 'seeAll'], locale)}
              theater={theaterReleaseHighlight}
              vod={vodReleaseHighlight}
            />
          </section>
        )}

        {nowShowingPosts.length > 0 && (
          <section className='homeTemplate__section'>
            <HomeCardScrollList
              title={t(messages, ['cardScrollList', 'nowShowing'], locale)}
              posts={nowShowingPosts}
              seeAllHref={nowShowingSeeAllHref}
              renderCardAction={renderCardAction}
            />
          </section>
        )}

        {curatedCollections.map((collection) => (
          <section key={collection.label} className='homeTemplate__section'>
            {collection.kind === 'posts' ? (
              <HomeCuratedPosts
                label={collection.label}
                description={collection.description}
                seeAllHref={collection.seeAllHref}
                seeAllLabel={t(messages, ['curated', 'seeAll'], locale)}
                posts={collection.posts}
                renderCardAction={renderCardAction}
              />
            ) : (
              <HomeCuratedSeries
                label={collection.label}
                description={collection.description}
                seeAllHref={collection.seeAllHref}
                seeAllLabel={t(messages, ['curated', 'seeAll'], locale)}
                workCountTemplate={t(messages, ['curated', 'seriesWorkCount'], locale)}
                items={collection.items}
                renderCardAction={renderCardAction}
              />
            )}
          </section>
        ))}

        <section className='homeTemplate__section'>
          <HomeRanking
            title={t(messages, ['ranking', 'title'], locale)}
            posts={rankingPosts}
            renderCardAction={renderCardAction}
          />
        </section>

        <section className='homeTemplate__section'>
          <HomeCardScrollList
            title={t(messages, ['cardScrollList', 'latest'], locale)}
            posts={latestPosts}
            seeAllHref={latestSeeAllHref}
            renderCardAction={renderCardAction}
          />
        </section>

        {/* ショート動画セクションは一時的に非表示（復活時はこのコメントアウトを解除する）
        {shortVideoPosts.length > 0 && (
          <section className='homeTemplate__section'>
            <HomeShorts
              title={t(messages, ['shorts', 'title'], locale)}
              posts={shortVideoPosts}
            />
          </section>
        )}
        */}

        <section className='homeTemplate__section'>
          <HomeCardScrollList
            title={t(messages, ['cardScrollList', 'anime'], locale)}
            posts={animePosts}
            seeAllHref={animeArchiveHref}
            renderCardAction={renderCardAction}
          />
        </section>

        <section className='homeTemplate__section'>
          <HomeCardScrollList
            title={t(messages, ['cardScrollList', 'highScore'], locale)}
            posts={highScorePosts}
            icon='star'
            renderCardAction={renderCardAction}
          />
        </section>

        <section className='homeTemplate__section'>
          <HomeRecommend
            title={t(messages, ['recommend', 'title'], locale)}
            seeAllLabel={t(messages, ['recommend', 'seeAll'], locale)}
            blocks={recommendBlocks}
            renderCardAction={renderCardAction}
          />
        </section>

        <section className='homeTemplate__section'>
          <HomeFeatured title={t(messages, ['featured', 'title'], locale)} items={featuredItems} />
        </section>

        <section className='homeTemplate__section'>
          <HomeVodFinder
            title={t(messages, ['vodFinder', 'title'], locale)}
            workCountSuffix={t(messages, ['vodFinder', 'workCountSuffix'], locale)}
            items={vodFinderItems}
          />
        </section>
      </div>
    </div>
    </PageLayout>
  );
  return sayo ? <sayo.Root>{content}</sayo.Root> : content;
};
