/**
 * `/api/media` で、WP から取得した画像を Cloudflare Images バインディング（`env.IMAGES`）で縮小する。
 *
 * - バインディング未設定や変換失敗は `unavailable` として返し、原画像の長期キャッシュを防ぐ。
 * - 元画像の幅が指定幅以下なら縮小しない。`info()` は課金対象外なので、先に寸法を確認してから変換する。
 * - 出力は WebP（品質 75）。GIF（アニメーションの可能性）・SVG などは対象外。
 */
import { getCloudflareContext } from '@opennextjs/cloudflare';

/** 変換結果。変換不要と変換不可を区別し、画像APIがキャッシュ方針を決める。 */
type MediaResizeResult =
  | { status: 'resized'; body: Buffer; contentType: string }
  | { status: 'unchanged' | 'unavailable' };

/** Images バインディングのうち、ここで使う部分だけの型（`@cloudflare/workers-types` を入れていないため）。 */
type ImagesInfo = { format: string; width?: number; height?: number };
type ImagesTransformationResult = { response: () => Response; contentType: () => string };
type ImagesTransformer = {
  transform: (options: { width: number; fit: 'scale-down' }) => ImagesTransformer;
  output: (options: { format: 'image/webp'; quality: number }) => Promise<ImagesTransformationResult>;
};
type ImagesBindingLike = {
  info: (stream: ReadableStream<Uint8Array>) => Promise<ImagesInfo>;
  input: (stream: ReadableStream<Uint8Array>) => ImagesTransformer;
};

const RESIZABLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const OUTPUT_QUALITY = 75;

/** 実行中の Worker から Images バインディングを取り出す。Worker 外（`next dev` など）では `undefined`。 */
const getImagesBinding = (): ImagesBindingLike | undefined => {
  try {
    const images: unknown = getCloudflareContext().env.IMAGES;
    return images ? (images as ImagesBindingLike) : undefined;
  } catch {
    return undefined;
  }
};

/** Buffer から読み取り用ストリームを作る（`info()` と `input()` はそれぞれストリームを消費する）。 */
const toStream = (body: Buffer): ReadableStream<Uint8Array> => new Blob([new Uint8Array(body)]).stream();

/**
 * 画像を指定幅に縮小する。
 *
 * @param body — WP から取得した原画像。
 * @param contentType — 原画像の `Content-Type`。
 * @param width — 縮小後の幅（`parseMediaWidth` で許可済みのもの）。
 * @returns 縮小後の画像、変換不要、変換不可のいずれか。
 */
export const resizeMediaImage = async (
  body: Buffer,
  contentType: string,
  width: number,
): Promise<MediaResizeResult> => {
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (!RESIZABLE_TYPES.has(mime)) return { status: 'unchanged' };
  const images = getImagesBinding();
  if (!images) return { status: 'unavailable' };
  try {
    const info = await images.info(toStream(body));
    if (!info.width) return { status: 'unavailable' };
    if (info.width <= width) return { status: 'unchanged' };
    const result = await images
      .input(toStream(body))
      .transform({ width, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: OUTPUT_QUALITY });
    const response = result.response();
    if (!response.ok) return { status: 'unavailable' };
    const resized = Buffer.from(await response.arrayBuffer());
    return { status: 'resized', body: resized, contentType: result.contentType() };
  } catch {
    return { status: 'unavailable' };
  }
};
