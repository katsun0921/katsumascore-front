/**
 * WordPress REST の投稿・カテゴリ・タグレスポンス用 Zod スキーマとパーサ。
 */
import { z } from "zod";

const renderedBlock = z.object({
  rendered: z.string(),
});

/** ACF review_score: coerce; 小数点第1位まで保持（1.0〜5.0）。範囲外は omit。 */
const optionalReviewScore = z.preprocess((arg: unknown) => {
  if (arg == null || arg === "") return undefined;
  const n = typeof arg === "string" ? Number.parseFloat(arg) : Number(arg);
  if (!Number.isFinite(n)) return undefined;
  const r = Math.round(n * 10) / 10;
  if (r < 1 || r > 5) return undefined;
  return r;
}, z.number().min(1).max(5).optional());

/** `media_details.sizes` の1サイズ分（WP が生成した縮小画像）。 */
const mediaSizeSchema = z
  .object({
    source_url: z.string(),
    width: z.coerce.number(),
    height: z.coerce.number(),
  })
  .passthrough();

/**
 * アイキャッチの寸法と縮小画像の一覧。
 * 画像によっては `media_details` が `[]`（メタデータ欠損）や `{}` になり、`sizes` も欠けうる。
 * 形が合わないときは `undefined` にして原寸画像へフォールバックし、投稿全体は落とさない。
 */
const mediaDetailsSchema = z
  .object({
    width: z.coerce.number().optional(),
    height: z.coerce.number().optional(),
    sizes: z.record(z.string(), mediaSizeSchema).optional(),
  })
  .passthrough()
  .optional()
  .catch(undefined);

const featuredMediaItemSchema = z
  .object({
    source_url: z.string(),
    media_details: mediaDetailsSchema,
  })
  .passthrough();

/** `_embedded` の代表フィールド（アイキャッチ・ターム群）。 */
export const WPEmbeddedSchema = z
  .object({
    "wp:featuredmedia": z.array(featuredMediaItemSchema).optional(),
    "wp:term": z
      .array(z.array(z.object({ name: z.string(), slug: z.string().optional() }).passthrough()))
      .optional(),
  })
  .passthrough();

/** ACF 等で使う真偽値のゆるい解釈 */
const looseBool = z.preprocess((v: unknown) => {
  if (v === "1" || v === 1 || v === true) return true;
  if (v === "0" || v === 0 || v === false || v === "" || v == null) return false;
  return Boolean(v);
}, z.boolean());

/** 本番で `acf_summary_group: null` が返ると子 object 型と不一致になり ACF 全体の parse が落ちるため正規化する */
const acfSummaryGroupSchema = z.preprocess(
  (v) => {
    if (v == null || v === false) return undefined;
    return v;
  },
  z
    .object({
      summary_jp: z.string().optional(),
      summary_en: z.string().optional(),
    })
    .passthrough()
    .optional(),
);

/** REST では `name` 空で `actor` が ID / 投稿オブジェクトになることがある（オブジェクトは unknown で通す） */
const actorFieldSchema = z
  .object({
    name: z.string().optional(),
    character: z.string().optional(),
    description: z.string().optional(),
    actor: z.unknown().optional(),
    role: z.string().optional(),
  })
  .passthrough();

const rentalRowSchema = z.object({
  service: z.string(),
  url: z.string(),
});

const displaySettingsSchema = z
  .object({
    is_featured: looseBool.optional(),
  })
  .passthrough()
  .optional();

/** REST が `lang: "JA"` や空文字・想定外の型を返すと ACF オブジェクト全体の parse が落ちるため、有効値のみ通す。 */
const acfLangFromRest = z.preprocess((v: unknown) => {
  if (v == null || v === "") return undefined;
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (t === "ja" || t === "en") return t;
    return undefined;
  }
  return undefined;
}, z.enum(["ja", "en"]).optional());

const wpPostAcfObjectSchema = z
  .object({
    lang: acfLangFromRest,
    review_score: optionalReviewScore,
    acf_summary_group: acfSummaryGroupSchema,
    actors_filed: z.array(actorFieldSchema).optional(),
    good_point_filed: z.unknown().optional(),
    official_url: z.string().optional(),
    official_sns: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
    /** ACF VOD配信サービス: status === "streaming" のとき配信中 */
    amazon_prime_video: z.object({ status: z.union([z.string(), z.literal(false)]) }).passthrough().optional(),
    netflix: z.object({ status: z.union([z.string(), z.literal(false)]) }).passthrough().optional(),
    hulu: z.object({ status: z.union([z.string(), z.literal(false)]) }).passthrough().optional(),
    unext: z.object({ status: z.union([z.string(), z.literal(false)]) }).passthrough().optional(),
    is_cinema_showing: looseBool.optional(),
    trailer_youtube_id: z.string().optional(),
    trailer_youtube: z.string().optional(),
    /** 記事紹介用のショート動画（ACF グループ）。YouTube のみ TOP ページのモーダル再生対象。TikTok は現状未使用 */
    short_movie: z.preprocess(
      (v) => {
        if (v == null || Array.isArray(v) || typeof v !== "object") return undefined;
        return v;
      },
      z
        .object({
          youtube: z.string().optional(),
          tiktok: z.string().optional(),
        })
        .partial()
        .optional(),
    ),
    /** 未設定の ACF select は REST で false / null になるため、投稿全体を無効にしない。 */
    rating: z.preprocess(
      (v: unknown) => (v == null || v === false || v === "" ? undefined : v),
      z.string().optional(),
    ),
    /** 本番で数値や空が混ざると string 解釈で ACF 全体の parse が落ちるため緩める */
    author_comment: z.preprocess(
      (v) => {
        if (v == null || v === "") return undefined;
        if (typeof v === "number" && Number.isFinite(v)) return String(v);
        return v;
      },
      z.string().optional(),
    ),
    rental_services: z.array(rentalRowSchema).optional(),
    release_date: z.string().optional(),
    /**
     * ACF グループ `release`（公開年 / 公開日 / シーズン / 話数）。
     * 本番では未入力時に `release_season: false` / `episode_count: ""` が返るため、
     * それぞれ union で受けて後段の正規化で落とす。
     */
    release: z.preprocess(
      (v) => {
        if (v == null || Array.isArray(v) || typeof v !== "object") return undefined;
        return v;
      },
      z
        .object({
          release_date: z.string().optional(),
          /** そのクール分の話数。未入力は空文字で返る */
          episode_count: z.union([z.number(), z.string()]).optional(),
          /** 季節まとめハブ（`seasonal_review` CPT）。未選択は false で返る */
          release_season: z
            .union([
              z.object({
                ID: z.number(),
                post_title: z.string().optional(),
                post_name: z.string().optional(),
              }).passthrough(),
              z.literal(false),
              z.number(),
            ])
            .optional(),
        })
        .passthrough()
        .optional(),
    ),
    copyright: z.string().optional(),
    /** タイトル上のタグライン（本番 post meta / ACF キー名 `tagline`） */
    tagline: z.preprocess(
      (v) => {
        if (v == null || v === "") return undefined;
        if (typeof v === "number" && Number.isFinite(v)) return String(v);
        return v;
      },
      z.string().optional(),
    ),
    display_settings: displaySettingsSchema,
  })
  .passthrough();

/** Production WP may return `acf: []` when REST exposes an empty list; coerce to undefined. */
const acfFromRest = z.preprocess((v: unknown) => {
  if (v == null) return undefined;
  if (Array.isArray(v)) return undefined;
  if (typeof v !== "object") return undefined;
  return v;
}, wpPostAcfObjectSchema.optional());

/** REST が `null` を返す環境があるため、アイキャッチ未設定を 0 に正規化する。 */
const featuredMediaIdFromRest = z.preprocess((v: unknown) => {
  if (v == null || v === "") return 0;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}, z.number());

/** 投稿 1 件の REST 形（ACF は寛容に `.passthrough()`）。 */
export const WPPostSchema = z
  .object({
    id: z.coerce.number(),
    slug: z.string(),
    link: z.string().optional(),
    title: renderedBlock,
    content: renderedBlock,
    excerpt: renderedBlock,
    date: z.string(),
    modified: z.string().optional(),
    featured_media: featuredMediaIdFromRest,
    meta: z.preprocess(
      (v) => {
        if (v == null || typeof v !== "object" || Array.isArray(v)) return undefined;
        return v;
      },
      z.record(z.string(), z.unknown()).optional(),
    ),
    _embedded: WPEmbeddedSchema.optional(),
    acf: acfFromRest,
  })
  .passthrough();

/** カテゴリターム。 */
export const WPCategorySchema = z
  .object({
    id: z.number(),
    slug: z.string(),
    name: z.string(),
    count: z.number(),
    parent: z.number(),
  })
  .passthrough();

/** 投稿タグターム。 */
export const WPTagSchema = z
  .object({
    id: z.number(),
    slug: z.string(),
    name: z.string(),
    count: z.number(),
  })
  .passthrough();

export type ParsedWPPost = z.infer<typeof WPPostSchema>;

/** `WPPostSchema` で検証し、失敗時は `null`。 */
export const parseWPPost = (data: unknown): ParsedWPPost | null => {
  const r = WPPostSchema.safeParse(data);
  return r.success ? r.data : null;
};
