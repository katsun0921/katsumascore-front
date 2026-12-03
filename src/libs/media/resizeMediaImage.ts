/**
 * `/api/media` で、WP から取得した画像を Cloudflare Images バインディング（`env.IMAGES`）で縮小する。
 *
 * - 縮小できない環境（`next dev` などでバインディングが無い）や失敗時は `null` を返し、呼び出し側は原画像を返す。
 * - 元画像の幅が指定幅以下なら縮小しない。`info()` は課金対象外なので、先に寸法を確認してから変換する。
 * - 出力は WebP（品質 75）。GIF（アニメーションの可能性）・SVG などは対象外。
 */
import { getCloudflareContext } from '@opennextjs/cloudflare';

/** 変換結果。`/api/media` の応答にそのまま使う。 */
export type ResizedMediaImage = { body: Buffer; contentType: string };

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
 * @returns 縮小後の画像。縮小しない・できないときは `null`。
 */
export const resizeMediaImage = async (
  body: Buffer,
  contentType: string,
  width: number,
): Promise<ResizedMediaImage | null> => {
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (!RESIZABLE_TYPES.has(mime)) return null;
  const images = getImagesBinding();
  if (!images) return null;
  try {
    const info = await images.info(toStream(body));
    if (!info.width || info.width <= width) return null;
    const result = await images
      .input(toStream(body))
      .transform({ width, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: OUTPUT_QUALITY });
    const resized = Buffer.from(await result.response().arrayBuffer());
    return { body: resized, contentType: result.contentType() };
  } catch {
    return null;
  }
};
