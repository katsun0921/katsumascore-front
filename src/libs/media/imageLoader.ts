/**
 * `next/image` のカスタムローダー（`next.config.ts` の `images.loaderFile`）。
 *
 * 自サイトの `/media/*` の画像にだけ `?w=<幅>` を付け、`/api/media` で表示幅に合わせて縮小させる。
 * それ以外（`public/` の静的画像・外部サイトの画像）は URL を変えずに返す。
 * 幅は Next.js が `deviceSizes` / `imageSizes`（= `imageWidths.ts`）から選んで渡す。
 */
import type { ImageLoaderProps } from 'next/image';

const MEDIA_PATH_PREFIX = '/media/';

/** 自サイトの origin（`NEXT_PUBLIC_SITE_URL`）。絶対URLの `/media/` がこのサイトのものか判定するのに使う。 */
const getSiteOrigin = (): string | undefined => {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!site) return undefined;
  try {
    return new URL(site).origin;
  } catch {
    return undefined;
  }
};

/**
 * `src` が自サイトの `/media/*` なら、幅を付けた URL を返す。
 *
 * @param props.src — 画像URL（相対 `/media/...` または `https://<サイト>/media/...`）。
 * @param props.width — Next.js が srcset 用に選んだ幅。
 * @returns 縮小用 URL。対象外の画像は `src` をそのまま返す。
 */
const mediaImageLoader = ({ src, width }: ImageLoaderProps): string => {
  if (src.startsWith(MEDIA_PATH_PREFIX)) return `${src}?w=${width}`;
  const siteOrigin = getSiteOrigin();
  if (!siteOrigin || !src.startsWith(`${siteOrigin}${MEDIA_PATH_PREFIX}`)) return src;
  return `${src}?w=${width}`;
};

export default mediaImageLoader;
