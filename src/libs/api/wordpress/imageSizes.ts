/**
 * WP アイキャッチの縮小画像（`media_details.sizes`）から、表示幅に合うものを選ぶ。
 * `next.config` が `images.unoptimized: true` のため Next.js 側では縮小されない。
 * WP が生成済みの縮小画像を使い、原寸画像のダウンロードを避ける。
 */

type MediaSize = { source_url: string; width: number; height: number };

/** `_embedded['wp:featuredmedia'][0]` のうち、縮小画像の選択に使う部分。 */
export type FeaturedMediaLike = {
  source_url: string;
  media_details?: {
    width?: number;
    height?: number;
    sizes?: Record<string, MediaSize>;
  };
};

/** 縦横比の許容差。これを超えるサイズはトリミング済み（例: 150x150 の thumbnail）とみなして使わない。 */
const ASPECT_TOLERANCE = 0.02;

/**
 * 幅が `minWidth` 以上の縮小画像のうち、いちばん小さい画像の URL を返す。
 *
 * - 原寸と縦横比が違うサイズ（トリミング済み）は、表示が切れるため候補から外す。
 * - 原寸より小さいものだけを候補にする（`full` や原寸と同じ幅は選ばない）。
 *
 * @param media — `_embedded['wp:featuredmedia'][0]`。未設定なら `undefined`。
 * @param minWidth — 表示に必要な画像の幅（px。CSS 幅 × 想定 DPR）。
 * @returns 縮小画像の URL。候補が無いとき（原寸が小さい・寸法不明・サイズ未生成）は `undefined`。呼び出し側は原寸にフォールバックする。
 */
export const pickSizedImageUrl = (media: FeaturedMediaLike | undefined, minWidth: number): string | undefined => {
  const details = media?.media_details;
  const fullWidth = details?.width;
  const fullHeight = details?.height;
  if (!details?.sizes || !fullWidth || !fullHeight) return undefined;
  const fullAspect = fullWidth / fullHeight;

  const candidates = Object.values(details.sizes).filter(
    (size) =>
      size.width >= minWidth &&
      size.width < fullWidth &&
      size.height > 0 &&
      Math.abs(size.width / size.height - fullAspect) / fullAspect <= ASPECT_TOLERANCE,
  );
  if (candidates.length === 0) return undefined;
  return candidates.reduce((min, size) => (size.width < min.width ? size : min)).source_url;
};
