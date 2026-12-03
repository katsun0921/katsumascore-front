/**
 * `/media/*` の画像を縮小するときに許可する幅（px）。
 *
 * `next.config.ts` の `images.deviceSizes` / `images.imageSizes` と、`/api/media` の縮小処理の両方がこの一覧を使う。
 * Cloudflare Images の課金は「元画像 × 幅」の組み合わせ（月ごと）で数えるため、幅の種類を絞って上限を決めている。
 * 一覧に無い幅が指定された場合、`/api/media` は縮小せず原画像を返す。
 */

/** `sizes` に `vw` を含む画像（ヒーロー背景・記事ヒーローなど）が使う幅。 */
export const MEDIA_DEVICE_SIZES = [640, 828, 1080, 1440] as const;

/** `sizes` が固定px の小さい画像（カード・アイコンなど）が使う幅。`MEDIA_DEVICE_SIZES` の最小値より小さくする。 */
export const MEDIA_IMAGE_SIZES = [128, 256, 384] as const;

const ALLOWED_WIDTHS: ReadonlySet<number> = new Set<number>([...MEDIA_IMAGE_SIZES, ...MEDIA_DEVICE_SIZES]);

/**
 * クエリの `w` を、許可された幅に限って数値で返す。
 *
 * @param raw — `req.query.w`（文字列・配列・未指定のいずれか）。
 * @returns 許可された幅。未指定・数値でない・一覧に無いときは `undefined`（呼び出し側は原画像を返す）。
 */
export const parseMediaWidth = (raw: string | string[] | undefined): number | undefined => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value)) return undefined;
  const width = Number(value);
  return ALLOWED_WIDTHS.has(width) ? width : undefined;
};
