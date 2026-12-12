import type { NextConfig } from "next";
import path from "path";
import { NORMALIZE_VERSION } from './src/libs/cache/version'
import { MEDIA_DEVICE_SIZES, MEDIA_IMAGE_SIZES } from './src/libs/media/imageWidths'

const isDevelopment = process.env.NODE_ENV === 'development'
const loadSayoStyles = isDevelopment || process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 全SSGを1ワーカーに集約し、WP共通通信の同時4件制限とキャッシュを共有する。
  experimental: { cpus: 1, staticGenerationMaxConcurrency: 4 },
  images: {
    // 画像は `/media/*`（api/media）経由で配信し、cms のホスト名を公開側へ出さない。
    // OpenNext の `/_next/image` は相対URLを静的アセットからしか取れず `/media/*` を扱えないため使わない。
    // 代わりにカスタムローダーが `/media/*?w=<幅>` を srcset に並べ、api/media が Cloudflare Images で縮小する。
    loader: 'custom',
    loaderFile: './src/libs/media/imageLoader.ts',
    deviceSizes: [...MEDIA_DEVICE_SIZES],
    imageSizes: [...MEDIA_IMAGE_SIZES],
  },
  async rewrites() {
    // `/media/<path>` → `pages/api/media/[...path].ts`（i18n の接頭辞は付けない）
    return [{ source: '/media/:path*', destination: '/api/media/:path*', locale: false }];
  },
  i18n: {
    locales: ['default', 'ja', 'en'],
    defaultLocale: 'default',
    localeDetection: false,
  },
  async headers() {
    // Cache-Control 設計（設計書 ④ に準拠）
    // ISR revalidate と s-maxage を揃えることで Next ↔ Edge の二重 TTL を整合させる。
    // stale-while-revalidate により期限切れ時も旧版を即返しつつ裏で更新する。
    return [
      // 全ページ共通: normalize バージョンを付与（Cloudflare Cache Key 用）
      {
        source: '/(.*)',
        headers: [{ key: 'x-normalize-version', value: NORMALIZE_VERSION }],
      },
      // 記事詳細ページ（SSG。配信キャッシュTTLは従来どおり）
      {
        source: '/:locale(ja|en)/:type(anime|drama|movie)/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400' }],
      },
      {
        source: '/:type(anime|drama|movie)/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400' }],
      },
      // 季節レビュー詳細・actor詳細（記事相当）
      {
        source: '/:locale(ja|en)?/seasonal-reviews/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400' }],
      },
      {
        source: '/actor/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400' }],
      },
      // TOP ページ（ISR 300s に対応）
      {
        source: '/',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=600' }],
      },
      {
        source: '/:locale(ja|en)',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=600' }],
      },
      // カテゴリ一覧・VOD 一覧（ISR 600s に対応）
      {
        source: '/:locale(ja|en)?/:type(anime|drama|movie|vod)',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/:locale(ja|en)?/:type(anime|drama|movie)/page/:page',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/:locale(ja|en)?/vod/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/:locale(ja|en)?/vod/:slug/page/:page',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/:locale(ja|en)?/genre/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      // `?p=N` は `/genre/:slug` 側のルールで一致する。
      // この `/p/:page` は middleware の内部 rewrite 先として残す
      {
        source: '/:locale(ja|en)?/genre/:slug/p/:page',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/:locale(ja|en)?/seasonal-reviews',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      // 劇場公開中の作品一覧（ISR 600s に対応）
      {
        source: '/:locale(ja|en)?/now-showing',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/featured',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      {
        source: '/:locale(ja|en)?/tag/:slug',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      // `?p=N` は `/tag/:slug` 側のルールで一致する。
      // この `/p/:page` は middleware の内部 rewrite 先として残す
      {
        source: '/:locale(ja|en)?/tag/:slug/p/:page',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      // RSS / sitemap（SSR で個別に設定済みだが念のため統一）
      {
        source: '/:file(sitemap.xml|feed)',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=1800' }],
      },
      // 検索結果ページシェル（SSG シェル自体はキャッシュ可だが API レスポンスは private）
      {
        source: '/search',
        headers: [{ key: 'Cache-Control', value: 'public, s-maxage=600, stale-while-revalidate=1800' }],
      },
      // プレビュー（Cookie 認証が必要なためキャッシュ禁止）
      {
        source: '/api/preview(.*)',
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      },
    ]
  },
  async redirects() {
    return [
      {
        source: "/author/:slug",
        destination: "/404",
        permanent: false,
      },
      // 月別アーカイブ
      {
        source: "/:year(\\d{4})/:month(\\d{2})",
        destination: "/404",
        permanent: false,
      },
      // ページネーションを `?p=N` に一本化する。
      // `/p/N` と `?p=N` の両方が 200 を返し、Search Console で別ページとして
      // 扱われていたため、旧形式は 301 で恒久的に寄せる。
      {
        source: "/:locale(ja|en)/genre/:slug/p/:page(\\d+)",
        destination: "/:locale/genre/:slug?p=:page",
        permanent: true,
      },
      {
        source: "/:locale(ja|en)/tag/:slug/p/:page(\\d+)",
        destination: "/:locale/tag/:slug?p=:page",
        permanent: true,
      },
      // ロケール接頭辞なし（`/genre/foo/p/2`）も同様に寄せる
      {
        source: "/genre/:slug/p/:page(\\d+)",
        destination: "/genre/:slug?p=:page",
        permanent: true,
      },
      {
        source: "/tag/:slug/p/:page(\\d+)",
        destination: "/tag/:slug?p=:page",
        permanent: true,
      },
    ];
  },
  sassOptions: {
    additionalData: `@use "${path.resolve('./src/styles/scss/global/variable/colors.scss')}" as *; @use "${path.resolve('./src/styles/scss/global/variable/fontWeight.scss')}" as *; $load-sayo-styles: ${loadSayoStyles}; $load-devtools-styles: ${isDevelopment};`,
  },
};

export default nextConfig;
