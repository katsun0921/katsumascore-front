# KatsumaScore フロントエンド設計・移行ガイド（AGENTS.md）

> v4.5 ― OpenNextトラブル記録の追記先を統一
> 2026年9月10日

## ■ 本ドキュメントの位置付け

本ドキュメントは以下を統合した唯一の正規仕様である：

- WordPress → Next.js移行ガイド
- フロントエンド設計規約
- Storybook設計ルール

---

## ■ GitHub 運用ルール

### PR 記述言語（必須）

**PR のタイトル・本文はすべて日本語で記述する。**

| 項目 | ルール |
|------|--------|
| タイトル | `feature:` または `bug:` prefix + 日本語要約 |
| 概要 | 日本語で記述 |
| コード変更サマリー | 日本語で記述 |

```
✅ 正しい例
タイトル: feature: PostCard コンポーネントを追加
概要: 記事一覧ページでサムネイル付きカードを表示するために PostCard を新規作成した。

❌ 禁止例
タイトル: feat: Add PostCard component
概要: Added PostCard component for displaying article thumbnails.
```

### PR のラベル（必須）

PRを作成するときは、`patch`・`minor`・`major` のどれか1つのラベルを必ず付ける。マージ時に共通ワークフロー `release-tag` が版を上げる：`major` は1桁目、`minor` は2桁目、`patch` は3桁目（ラベルなしも3桁目だが、付け忘れと区別するため `patch` を付ける）。複数付けたときは `major`、`minor`、`patch` の順に優先する。ラベルはマージする前に付ける（マージ後に付けても、打ったタグは変わらない）。どれにするかは変更の大きさで決め、決められないときは利用者に確認する。

### PR のラベル（必須）

PRを作成するときは、`patch`・`minor`・`major` のどれか1つのラベルを必ず付ける。マージ時に共通ワークフロー `release-tag` が版を上げる：`major` は1桁目、`minor` は2桁目、`patch` は3桁目（ラベルなしも3桁目だが、付け忘れと区別するため `patch` を付ける）。複数付けたときは `major`、`minor`、`patch` の順に優先する。ラベルはマージする前に付ける（マージ後に付けても、打ったタグは変わらない）。どれにするかは変更の大きさで決め、決められないときは利用者に確認する。

---

## ■ OpenNextトラブル記録（必須）

OpenNext / Cloudflare Workersに関する障害、再現結果、原因、回避策、バージョン変更、上流Issue・PRの状況は、必ず [`docs/develop/opennext_pages_router_custom_404.md`](docs/develop/opennext_pages_router_custom_404.md) に追記する。READMEには詳細を書かず、この記録へのリンクだけを維持する。関連するトラブル記録を別ファイルへ分散させない。

---

## ■ 最重要原則（必読）

### 1. レイヤー構成

```
components/
├── ui-parts/        ← 純粋UI（最小単位）
├── ui-layout/       ← 構造（配置・骨格）
├── ui-section/      ← 意味を持つUIまとまり
├── ui-home/         ← Home ページ専用の意味あるUI
├── features/        ← ロジック（hooks / state / ドメイン知識）
├── templates/       ← 画面構造
├── docs/            ← Storybook専用ドキュメント
└── typography/      ← タイポグラフィ仕様
```

---

### 2. レイヤー責務

| レイヤー | 役割 | ルール |
|----------|------|--------|
| components/ui-parts | 純粋UI（Score, Heading, Badge等） | propsの値を表示するのみ。hooks/state禁止。i18nのみ許可 |
| components/ui-layout | 構造（Header, Footer, Sidebar等） | ロジック禁止。データ依存禁止。childrenで構成 |
| components/ui-section | 意味を持つUIまとまり（PostList, PostSection等） | ロジック禁止。データはpropsで受け取る。hooks禁止 |
| components/ui-home | Home ページ専用の意味あるUI（HomeCard, HomeCardScrollList等） | ロジック禁止。HomeTemplateからのみ参照される。hooks禁止 |
| components/features | 機能コンポーネント（PostCard, Search, VodItem等） | hooks/state使用可。ui-parts/ui-sectionを組み合わせる |
| components/templates | 画面構造（HomeTemplate, PostDetail等） | ページ単位の組み立て |
| components/docs | Storybook専用（DesignRules等） | 設計・デザインルールの可視化 |
| components/typography | タイポグラフィ仕様 | フォント・サイズトークンの可視化 |
| pages | ルーティング・組み立て | |

### 判断基準（コンポーネント配置のフローチャート）

1. **Q1：ロジック（hooks / state）を持つか？** → YES：features / NO：次へ
2. **Q2：意味を持つUIのまとまりか？** → YES：ui-section / NO：次へ
3. **Q3：レイアウト（配置・骨格）か？** → YES：ui-layout / NO：ui-parts

---

### 3. WordPress依存の隔離

❌ 禁止: post.title.rendered  
✅ 必須: normalizedPost.title

### 固定ページの親子URL（必須）

- WordPress固定ページの親子関係は公開URLにも反映する。子ページをルート直下のslugだけで表示しない。
- 正規URLは `/{locale}/{親slug}/{子slug}`。祖先が複数ある場合も階層を保持する。
- 例: `featured-article` の子ページは `/ja/featured-article/the-lord-of-the-rings-trilogy`。
- 旧フラットURLから正規URLへは **301** で転送する。Next.jsの `permanent: true`（308）で代用しない。
- canonical・OG URL・サイト内リンクも正規URLにそろえる。
- 季節レビューなど専用ルートが既にあるページは、その既存の正規化ルールを優先する。

### 4. WordPress REST スキーマの欠損値チェック（必須）

- `src/libs/api/wordpress/schema.ts` の ACF フィールドを追加・変更するときは、実際の REST 応答で未設定値が `undefined` / `null` / `false` / `""` / `[]` のどれになるか確認する。型の想像だけで `z.string().optional()` などを指定しない。
- 未設定の補助フィールドを正規化する際は、そのフィールドだけを `undefined` にし、`WPPostSchema` の失敗で投稿全体が一覧から消えないようにする。必要な値の不正を無条件に通す変更はしない。
- `rating` は未設定時に `false` または `null` が返りうる。これを文字列だけのスキーマで検証すると、TOPページの `mapWPPostToPost` が投稿を除外する。
- ACF スキーマ変更時は、未設定値と正常値を含む `tests/unit/wp-post-schema.test.ts` を更新し、`npm run test:wp-schema` を実行する。この検査は PR の CI でも実行する。

---

## ■ UI設計原則（追加）

### 1. コンポーネント責務分離（厳守）

- PostCard：最小UI（データ表示のみ） → features/Post/
- PostVariants：レイアウト差分（ラップのみ） → features/Post/
- PostList：配置（レイアウトエンジン） → ui-section/
- PostSection：意味と余白 → ui-section/
- Template：画面構造 → templates/

✅ 必須:
- すべてのTemplateは`PageLayout`でラップする（Header/Footerを含むため）

❌ 禁止:
- variantによる分岐（variant="grid" など）
- コンポーネント内でのデータ取得
- UIとレイアウト責務の混在

---

### 2. レイアウト設計原則

- 余白は親コンポーネントが管理する
- 子コンポーネントはmarginを持たない
- 高さは「揃える / 崩す」を意図的に設計する
- grid崩れを許容しない

#### SPファーストDOM（厳守）

**HTMLのDOM順はSP表示順に合わせる。PCレイアウトへの変更はCSSのみで行う。**

- DOMの並び順 = SPで画面に表示される順序
- PCで位置が変わる要素（サイドバー等）は `grid-column` / `grid-row` / `order` で再配置する
- `display: none` で要素を切り替えるDOMの二重管理は禁止

```tsx
{/* ✅ 正しい — DOM順はSP基準、PCはCSSで右列へ移動 */}
<div className='homeTemplate__body'>        {/* lg: grid 2カラム */}
  <section>メインA</section>               {/* lg: grid-column: 1 */}
  <section className='--sidebar'>サイド1</section>  {/* lg: grid-column: 2 */}
  <section>メインB</section>               {/* lg: grid-column: 1 */}
  <section className='--sidebar'>サイド2</section>  {/* lg: grid-column: 2 */}
</div>

{/* ❌ 禁止 — PCとSPで別DOMを用意する二重管理 */}
<div className='hidden lg:block'><Sidebar /></div>
<div className='lg:hidden'><Sidebar /></div>
```

---

### 3. Storybook設計原則

- StorybookはUI確認ツールではなくUI仕様書とする
- 必ず異常系（Chaos）を含める
- 以下を最低限含める:
  - LongTitle
  - NoImage
  - MixedData
  - Dense（10+）
  - Extreme（20+）

---

### 4. データ設計原則

- APIレスポンスは必ずtransformする
- UIは正規化データのみ扱う
- null / 欠損を前提に設計する

---

### 5. 禁止ルール（強化）

- fetchをcomponents内で使用
- WordPressレスポンスを直接使用
- any型の使用
- ハードコードカラー（#xxxxxx）
- Tailwindの色指定（bg-blue-500など）
- `<a href="...">` によるページ遷移 → `<Link>` from `next/link` を使用
- `<img>` タグの使用 → `<Image>` from `next/image` を使用
- `style` propの直接使用 → featuresからのpropsとして受け取る場合のみ許可
- `function` キーワードによる関数宣言 → Arrow関数のみ使用する（`.tsx` / `.ts` すべてに適用）
- 三項演算子・条件分岐の複雑化 → `const x = a > 0 ? b : c` のような単純な三項演算子と、1回のみの `if / else` のみを許可する。ネストした三項演算子・複数の `if-else if` チェーン・`switch` 文は禁止

---

### 7. ディレクトリ単一コンポーネントルール（厳守）

**1ディレクトリに配置するコンポーネントは1つのみ。**

あるコンポーネントの子コンポーネントは、同じディレクトリに置かず適切なレイヤーに移動する。
このルールは ui-parts / ui-layout / ui-section / features / templates すべてのレイヤーに適用する。

```
❌ 禁止
components/ui-layout/Sidebar/
├── Sidebar.tsx
├── Profile/        ← 子コンポーネントを同階層に置くのは禁止
└── WorkInfo/

✅ 正しい
components/ui-layout/Sidebar/
└── Sidebar.tsx     ← Sidebar のみ

components/features/Sidebar/
├── Profile/
└── WorkInfo/
```

- ロジック（hooks/state）を持つ子コンポーネント → `features/`
- 意味を持つUIまとまり → `ui-section/`
- 汎用的でドメイン非依存な子コンポーネント → `ui-parts/`

---

### 6. Lintによる設計強制

本プロジェクトでは以下を自動検出する:

- variantの不正使用
- コンポーネント内fetch
- Story未作成
- ディレクトリ構造違反

👉 設計は「守るもの」ではなく「破れないもの」とする

---

## ■ ディレクトリ構成（最新版）

```
src/
├── components/
│   ├── ui-parts/              ← 純粋UI（props表示のみ）
│   │   ├── Badge/
│   │   ├── Breadcrumb/
│   │   ├── CTAButton/
│   │   ├── Heading/
│   │   ├── PostCard/           ← Container / Media / Body / Skeleton 等の基礎部品
│   │   ├── Score/
│   │   ├── ScoreHexBadge/
│   │   ├── SearchResultItem/
│   │   ├── ShareButtons/
│   │   ├── Tag/
│   │   ├── VideoEmbed/
│   │   ├── VodDots/
│   │   ├── VodLink/
│   │   └── VodMenuItem/
│   │
│   ├── ui-layout/             ← 構造（配置・骨格）
│   │   ├── Container/
│   │   ├── Footer/
│   │   ├── Grid/
│   │   ├── Header/
│   │   └── Sidebar/
│   │
│   ├── ui-section/            ← 意味を持つUIまとまり
│   │   ├── PostCard/           ← PostCardImgTop / ImgLeft / ImgOverlay
│   │   ├── PostList/
│   │   ├── PostListRow/
│   │   ├── PostSection/
│   │   └── ProductBlock/      ← WordPress ACF ブロック（Gutenberg挿入用）表示確認専用TSX
│   │
│   ├── ui-home/               ← Home ページ専用の意味あるUI（HomeTemplateからのみ参照）
│   │   ├── HomeCard/
│   │   └── HomeCardScrollList/
│   │
│   ├── templates/
│   │   ├── HomeTemplate/
│   │   ├── ListTemplate/
│   │   ├── NotFoundTemplate/
│   │   ├── PageLayout/
│   │   └── PostDetail/
│   │
│   ├── features/
│   │   ├── navigation/        ← ナビゲーション系
│   │   │   ├── HeaderNav/
│   │   │   └── HamburgerMenu/
│   │   ├── search/            ← 検索系
│   │   │   ├── Search/
│   │   │   └── SearchModal/
│   │   ├── vod/               ← VOD系
│   │   │   ├── VodItem/
│   │   │   ├── VodMenu/
│   │   │   └── VodBadge/
│   │   ├── pagination/        ← ページネーション
│   │   │   └── Pagination/
│   │   ├── Post/              ← 記事系
│   │   │   ├── PostCard/
│   │   │   ├── PostContent/
│   │   │   ├── PostDate/
│   │   │   ├── types/
│   │   │   ├── mocks/
│   │   │   └── index.ts
│   │   └── ...
│   │
│   ├── docs/                  ← Storybook専用ドキュメント
│   │   └── DesignRules/
│   │
│   └── typography/            ← タイポグラフィ仕様
│       └── Typography/
│
├── lib/
│   └── api/
│       ├── wordpress.ts
│       └── wordpress.schema.ts
│
├── pages/
├── styles/
├── types/
└── ui-proposals/          ← UIプロトタイプ・提案HTML（実装前の確認用）
```

---

## ■ src/libs のドキュメント（必須）

`src/libs` 配下の `.ts` ファイルでは、**振る舞いを持つ単位**（`export` する関数、クラスのメソッド、モジュール内のローカル関数で他から参照される処理の塊）ごとに、その直前に**説明コメント**を付ける。

| 項目 | ルール |
|------|--------|
| 形式 | JSDoc（`/** ... */`）を推奨 |
| 言語 | 日本語 |
| 内容 | 何をするか、主な引数・戻り値、優先順位やデフォルトなど呼び出し側が誤用しにくい情報 |
| ファイル全体 | モジュールの役割はファイル先頭のブロックコメントでまとめてよい（`import` の直後でも可） |
| 対象外 | 型・定数のみで関数・メソッドを持たないファイル |

詳細なファイル役割の一覧は [`.claude/rules/src/libs.md`](.claude/rules/src/libs.md) を参照する。

---

## ■ スタイリング設計（厳守）

### 原則：Tailwind を優先し、SCSS は限定的に使用する

| 対象 | 技術 |
|------|------|
| pages | Tailwind |
| components/ui-parts | Tailwind 必須。SCSSは最小限のみ許可（装飾用途） |
| components/ui-layout | Tailwind |
| components/ui-section | SCSS（コンポーネントスコープ）※レイアウト系の複雑さを許容 |
| components/ui-home | SCSS（コンポーネントスコープ）※ページ固有のスタイル複雑さを許容 |
| components/templates | Tailwind |
| components/features | SCSS（コンポーネントスコープ）※ドメインロジックに依存し複雑になるため許容 |

### Tailwind使用ルール

- `padding` / `margin` / `text-align` / `display` / `gap` / `flex` / `grid` 等のレイアウト・余白はTailwindで記述する
- TailwindのspacingはDesign Tokenに定義された値のみ使用する
- 使用可能なspacingは `0 / 1 / 2 / 3 / 4 / 5 / 6 / 8 / 10 / 12` のみとする
- デザイン指定の値がTokenに存在しない場合は、最も近いspacing tokenへ丸めて実装する
- 例: `14px` は `p-3`、`18px` は `p-4`、`28px` は `p-6`、`36px` は `p-8` を使う
- `p-[14px]` / `gap-[18px]` のような arbitrary value は使用禁止
- カラーは必ずCSS変数経由で指定する（例: `bg-[var(--color-footer)]`）
- Tailwindのデフォルトカラークラス（`bg-blue-500` など）は使用禁止
- CSS変数の色値はHEXで定義する（例: `#2563eb`）。透明度が必要な場合のみ `rgba()` を許可する

### SCSSの使用範囲（features のみ）

- `font-family` / `font-size` / `letter-spacing` / `line-height` などタイポグラフィ
- `color`（値はHEX。透明度が必要な場合のみ `rgba(var(--color-xxx-rgb), 0.x)` を使用）
- `transition` / `transform` などアニメーション
- `:hover` / `:focus` などインタラクション
- `@media` によるレスポンシブ（gapの調整など細粒度のもの）

### @media クエリの管理（重要）

- ブレークポイントの値は `globals.css` の `@theme` で一元管理する
- コンポーネント（TSX / SCSS）に `@media (max-width: 480px)` や `@media (min-width: 1024px)` などの値を直接書かない
- レスポンシブはTailwindのプレフィックス（`sm:` / `md:` / `lg:`）で表現する
- SPファーストを原則とし、Media Queryは `min-width` を使用する

```css
/* globals.css — ブレークポイント定義 */
@theme inline {
  --breakpoint-lg: 768px;
}
```

```tsx
{/* コンポーネント — Tailwind プレフィックスで使用 */}
<ul className='flex gap-3 sm:gap-4 lg:gap-6'>
```

### 混在禁止

❌ ui-layout・templatesのコンポーネントに`.scss`ファイルを作成しない
❌ featuresのコンポーネントでTailwindの余白・レイアウトクラスを使用しない。ビジネスロジックや複雑なレイアウトが多々あるためscssファイルのみで運用をする
❌ コンポーネントのTSX / SCSSに`@media`のブレークポイント値を直書きしない
❌ TailwindのspacingにDesign Token外の値を使わない
❌ Tokenにない値を arbitrary value で逃がさない
❌ `globals.css`にクラスセレクター（`.foo { }`）を書かない → コンポーネントのSCSSに書く

### font-weight は3段階（必須）

使える太さは **400（normal）/ 500（medium）/ 700（bold）** の3つだけとする。600・900 など中間や極端な太さは使わず、700 に統一する。

| 指定方法 | 400 | 500 | 700 |
|---|---|---|---|
| Tailwind | `font-normal` | `font-medium` | `font-bold` |
| SCSS | `400` / `normal` | `500` / `var(--font-weight-medium)` | `700` / `bold` / `var(--font-weight-bold)` |

- 理由: 見出しの Kaisei Tokumin は可変フォントが無く、太さ1種類ごとに全ページ共通の CSS が約31KB（圧縮後）増えて表示を遅らせるため、400 / 700 だけを読み込む。本文・UI の Noto Sans JP / Inter は可変フォントで、どの太さも指定どおりに表示される。600 や 900 を使うと、書体によって 700 になったりならなかったりして見た目がそろわない
- `font-semibold` / `font-extrabold` / `font-black` / `font-[600]`、`font-weight: 600` などは使わない
- 新しい太さが必要になったら、`src/pages/_app.tsx` の next/font の指定（Kaisei Tokumin の `weight`）と、CSS の増加量を確認してから決める
- 検査: TSX は ESLint `katsumascore-ui/no-unsupported-font-weight`、SCSS は stylelint `declaration-property-value-allowed-list` でエラーにする

### Typography同期ルール（必須）

`globals.css`の以下のトークンを追加・削除・変更したら、`src/components/typography/Typography/Typography.tsx`の対応するデータ配列を必ず同期する。

| 変更したトークン | 更新する配列 |
|---|---|
| `--color-*` | `brandColors` / `surfaceColors` / `textAndFeatureColors` / `serviceColors` |
| `--font-*` | `fontEntries` |
| `--font-size-*` | `fontSizeEntries` |

---

## ■ コンポーネント設計

### PostCard（基準設計）

type PostCardData = {
  id: number
  title: string
  excerpt: string
  thumbnail: string
  score?: number
  category?: string
  href: string
}

---

### ■ Post構造設計（重要）

PostCard → UI最小単位（features/Post/）  
PostVariants → レイアウト差分（features/Post/）  
PostList → 配置（ui-section/）  
PostSection → 意味（ui-section/）  
Template → 画面（templates/）

👉 variantではなく構造で解決する

---

## ■ レンダリング方式（厳守）

| ページ種別 | レンダリング方式 | 備考 |
|-----------|----------------|------|
| 固定ページ | SSG | `getStaticProps` / App Router: `generateStaticParams` |
| LP / 特集 | SSG | 同上 |
| 記事・詳細ページ | SSG | 日次ビルドで全件事前生成 + `fallback: 'blocking'`。正常ページに `revalidate` を置かない（404のみ `REVALIDATE_NOT_FOUND`）。パスは `staticPaths.ts` で列挙 |
| 一覧・アーカイブ | ISR | `revalidate` を設定する |
| TOP | ISR + 動的取得 | ベースはISR、パーソナライズ等は client-side fetch |
| VOD | SSR | `getServerSideProps` / App Router: `dynamic = 'force-dynamic'` |

### 適用ルール

- ページファイル（`pages/` または `app/`）には必ずレンダリング方式をコメントで明記する
- ISRの `revalidate` 値はページごとに要件定義で決定する（デフォルト: 60秒）
- SSGページで動的データが必要な場合は client-side fetch（SWR / React Query）を使う
- SSRはVODページのみに限定する。パフォーマンス上の理由から他ページへの拡大を禁止する

---

## ■ データフロー

WordPress API
↓
lib/api
↓
features（正規化）
↓
components
↓
pages

### WordPress 記事の言語（ja / en）

- **Polylang は使用しない。** 投稿が日本語か英語かは **ACF の `lang` フィールド**を正とする（`src/libs/api/wordpress/lang.ts` の `detectLang`）。
- REST リクエストに `?lang=ja` / `?lang=en` を付与する場合があるが、WP 側で無視されうる。**一覧・詳細の最終的な言語切り分けは `normalizePosts` / `mapWPPostToPost` 後の `m.lang` で行う。**

---

## ■ 禁止事項

- WordPress生データの使用
- componentsにロジックを書く
- スタイル責務違反
- PageLayoutに処理を書く

---

## ■ i18n設計

### 原則

- 設計しすぎない。実際の使用頻度から最適化する
- 初期はコンポーネント単位で分散し、問題を観測してから共通化する

### フェーズ構成

| フェーズ | 状態 | 内容 |
|----------|------|------|
| 1（現行） | 運用中 | コンポーネント単位のi18n |
| 2 | 将来 | 頻出語の検知・警告 |
| 3 | 将来 | global i18nへ昇格（Design Token化） |
| 4 | 将来 | `/src/i18n/messages.ts` に統合 |

### フェーズ1ルール（厳守）

- i18nは各コンポーネント内に閉じる
- messagesはコンポーネント配下の `i18n.ts` に定義する
- keyはUI構造ベースで命名する（意味ベース禁止）
- path配列でアクセスする（string直書き禁止）

```ts
// ✅ 正しい
const label = t(messages, ['header', 'search'], locale)

// ❌ 禁止
const label = “検索”
```

### 実装構成（確定）

```
src/i18n/
├── t.ts          — t(messages, path[], locale) 関数。missing時にconsole.warn
└── provider.tsx  — I18nProvider + useLocale() hook

components/Header/
└── i18n.ts       — コンポーネントローカルのメッセージ定義
```

### i18n.ts の書き方

```ts
export const messages = {
  logo: {
    alt: { ja: 'KatsumaScore', en: 'KatsumaScore' },
  },
  cta: {
    watch: { ja: '動画配信を探す', en: 'Find Streaming' },
  },
} as const
```

- `as const` 必須
- keyはUI構造ベース（`logo.alt`、`cta.watch` など）
- ja / enの両キー必須

### コンポーネントでの使い方

```tsx
import { useLocale } from '@/i18n/provider'
import { t } from '@/i18n/t'
import { messages } from './i18n'

const locale = useLocale()
const label = t(messages, ['cta', 'watch'], locale)
```

### ESLintルール

`katsumascore-ui/no-hardcoded-i18n` — 日本語・英語単語のハードコードを検出（現在: `warn`）

- 将来的に `error` へ昇格する
- 例外はコメントで個別に許可する:

```ts
// eslint-disable-next-line katsumascore-ui/no-hardcoded-i18n
const label = “OK”
```

### Storybook検証

- `I18nProvider` は `.storybook/preview.ts` のdecoratorで全Storyに適用済み
- toolbar（globeアイコン）でja / enをリアルタイム切替可能
- 翻訳漏れは `console.warn` で検知する
- locale固定のStoryは `globals: { locale: 'en' }` で指定する

```ts
export const English: Story = {
  globals: { locale: 'en' },
}
```

---

## ■ 最終指針

このプロジェクトは「WordPressテーマの移植」ではない。
“再設計されたフロントエンド”である。

## ■ Claude Code 向けの運用と最重要ルールの要約（旧 CLAUDE.md）

`CLAUDE.md` は本ファイルを読み込むだけにした。旧 `CLAUDE.md` にあった内容を、以下に移した（上の本文と重なる節は、要約として残している）。

最重要ルールのみを記載する。詳細は以下の rules ファイルを参照する。**作業前に、変更するディレクトリに当てはまるファイルを読む。**
（Claude Code は、各ファイルの `paths` に当てはまるファイルを扱うときに自動で読み込む。Codex など他のエージェントは自動では読まないので、ここから読む。）

> **関連ドキュメント**
> - コンポーネント設計（`src/components/**`）: [`.claude/rules/src/components.md`](.claude/rules/src/components.md)
> - スタイリング（`src/**`）: [`.claude/rules/styling.md`](.claude/rules/styling.md)
> - libs 関数仕様（`src/libs/**`）: [`.claude/rules/src/libs.md`](.claude/rules/src/libs.md)
> - i18n実装（`src/components/**`・`src/i18n/**`）: [`.claude/rules/src/components/i18n-implementation.md`](.claude/rules/src/components/i18n-implementation.md)
> - Config 設計（`src/components/**`）: [`.claude/rules/src/components/config.md`](.claude/rules/src/components/config.md)
> - i18n と Config の責務分離（`src/components/**`）: [`.claude/rules/src/components/i18n.md`](.claude/rules/src/components/i18n.md)
> - PostPage の設計（`src/components/ui-section/PostPage/**`）: [`.claude/rules/src/components/ui-section/postpage.md`](.claude/rules/src/components/ui-section/postpage.md)
> - pages（`src/pages/**`）: [`.claude/rules/src/pages.md`](.claude/rules/src/pages.md)
> - API ルート（`src/pages/api/**`）: [`.claude/rules/src/pages/api.md`](.claude/rules/src/pages/api.md)
> - 型定義（`src/types/**`）: [`.claude/rules/src/types.md`](.claude/rules/src/types.md)
> - Storybook（`.storybook/**`）: [`.claude/rules/storybook.md`](.claude/rules/storybook.md)
> - パッケージ情報: [`package.json`](package.json)

---

### ■ Claude Code ワークフロー（推奨）

#### 作業の進め方

大きな変更・不慣れなコードへの修正は、必ず以下の順序で進める：

1. **Explore（調査）** — plan mode でコードを読み、変更箇所を把握する
2. **Plan（設計）** — 変更ファイルと実装方針を明示する
3. **Implement（実装）** — テストを書き、実装し、検証する
4. **Commit（コミット）** — 説明的なコミットメッセージで変更を記録する

小さな変更（typo修正・変数名変更・1ファイルのみの修正）は Explore/Plan を省略してよい。

#### 検証基準を必ず指定する（IMPORTANT）

Claude に実装を依頼するときは、**「どうすれば正しいか確認できるか」を必ず伝える**。

```
✅ 正しい依頼の例
「validateEmail 関数を実装してください。
テストケース: user@example.com → true、invalid → false。
実装後に npm test を実行して確認してください。」

❌ 不十分な例
「validateEmail を実装してください。」
```

- テストがある場合: `npm test` / `npm run lint` の実行を指示する
- 型チェックは `npm run typecheck` を使う（`tsc --noEmit` 単体だと `next-env.d.ts` が無い環境で画像モジュールの型解決に失敗する）
- UIの変更: スクリーンショットとの比較を指示する
- ビルドエラー: エラー全文を貼り付け、根本原因の修正を指示する

#### コンテキスト管理（IMPORTANT）

| 状況 | 対応 |
|------|------|
| 無関係なタスクへ移行するとき | `/clear` でコンテキストをリセットする |
| 同じ修正を2回以上やり直したとき | `/clear` して、より具体的なプロンプトで再開する |
| 調査に大量のファイル読み込みが必要なとき | サブエージェントに委譲して main コンテキストを汚染しない |
| 長期タスクで途中終了したとき | `claude --continue` で再開する |
| コンテキスト使用量を確認したいとき | `/context` で何が容量を消費しているか確認する |
| 部分的に圧縮したいとき | `/compact focus on the API changes` のように指示付きで圧縮する |
| 変更をやり直したいとき | `Esc + Esc` または `/rewind` で以前の状態に戻す |

#### CLAUDE.md 自体のメンテナンス

- 各ルールについて「これがないと Claude が間違えるか？」を確認する
- YESなら残す / NOなら削除する
- **目安は200行以内**。超えたら参照ドキュメントはスキル（`.claude/skills/`）へ移動する
- ルールが無視されていると感じたら CLAUDE.md が肥大化しているサイン → 精査して削る
- 言語・ディレクトリ固有のルールは `.claude/rules/` に分割できる（パス指定で自動ロード）
- 繰り返し呼び出すワークフローは `.claude/skills/` にスキルとして保存する（`/<name>` で呼び出し）

#### docs/FEATURE_LIST.md のメンテナンス（IMPORTANT）

**新機能の追加・既存機能の削除・大きなリファクタリングを行ったときは、必ず `docs/FEATURE_LIST.md` を同じコミット内で更新する。**

| 変更の種類 | 更新対象セクション |
|-----------|-----------------|
| ページ追加 / 削除 | §1 ページ一覧 |
| API エンドポイント追加 / 削除 | §2 API エンドポイント |
| コンポーネント追加 / 削除 / 別レイヤーへ移動 | §3 コンポーネント一覧 |
| lib 関数・hooks 追加 / 削除 | §4 ライブラリ関数 / §5 Hooks |
| 型定義追加 / 削除 | §6 型定義 |
| 翻訳ファイル追加 / 削除 | §7 i18n |
| `docs/develop/` → `docs/features/` へ昇格（仕様公開） | §10 関連ドキュメント |

> **docs/ ディレクトリ構成:** `features/`（使用中）/ `develop/`（開発中）/ `idea/`（未着手）/ `archive/`（完了・見送り）。詳細は [`docs/README.md`](docs/README.md) を参照。

> **Obsidian関連マップの更新（IMPORTANT）:** `docs/` にドキュメントを追加・削除・大幅リライトしたら、Obsidian Vault側の [`../obsidian/katsumascore-front/_関連マップ.md`](../obsidian/katsumascore-front/_関連マップ.md) も同じタイミングで更新する（新規ファイルの関連付け追加、削除ファイルの記載除去）。あわせてリポジトリ横断の関連がある場合は [`../obsidian/_横断マップ.md`](../obsidian/_横断マップ.md) も確認・更新する。これらのマップファイルは本リポジトリではなくObsidian Vault（`katsumscore/obsidian/`）側の管理物。


### ■ 最重要原則（必読）

#### レイヤー責務

| レイヤー | 役割 | ルール |
|----------|------|--------|
| ui-parts | 純粋UI | propsの値を表示のみ。hooks/state禁止 |
| ui-layout | 構造 | ロジック禁止。childrenで構成 |
| ui-section | 意味を持つUIまとまり | ロジック禁止。データはpropsで受け取る |
| ui-home | Home専用UI | ロジック禁止。HomeTemplateからのみ参照 |
| features | ロジック | hooks/state使用可 |
| templates | 画面構造 | PageLayoutでラップ必須 |

**配置フローチャート:** ロジックあり → features / 意味あるUI → ui-section / レイアウト → ui-layout / それ以外 → ui-parts

#### WordPress依存の隔離

❌ 禁止: `post.title.rendered`  
✅ 必須: `normalizedPost.title`

#### WordPress REST スキーマの欠損値チェック

- `src/libs/api/wordpress/schema.ts` の ACF フィールドを追加・変更するときは、実際の REST 応答で未設定値（`undefined` / `null` / `false` / `""` / `[]`）を確認し、必要な値だけ正規化する。`z.string().optional()` は `null` や `false` を許可しない。
- 補助フィールドの型違いで `WPPostSchema` が投稿全体を落とさないか、`mapWPPostToPost` を通して検証する。`rating: false/null` は TOP の記事が消える原因になりうる。
- ACF スキーマを変更したら `tests/unit/wp-post-schema.test.ts` に正常値と未設定値のケースを追加し、`npm run test:wp-schema` を実行する。PR の CI でも同じ検査を実行する。

---

### ■ 禁止ルール

**YOU MUST NOT** 以下を行うこと：

- fetchをcomponents内で使用・WordPressレスポンスを直接使用・any型の使用
- ハードコードカラー（`#xxxxxx`）・Tailwindの色指定（`bg-blue-500`など）
- `<a href>` によるページ遷移 → `<Link>` 使用 / `<img>` → `<Image>` 使用
- `function` キーワードによる関数宣言 → Arrow関数のみ（`.tsx` / `.ts` すべて）
- ネストした三項演算子・`if-else if` チェーン・`switch` 文
- 1ディレクトリに複数コンポーネントを配置
- どこからもimportされていないファイルを放置する → **削除する**。残す場合はファイル先頭に理由をコメントで明記する

---

### ■ レンダリング方式（厳守）

| ページ種別 | 方式 | 備考 |
|-----------|------|------|
| 固定ページ / LP | SSG | `getStaticProps` |
| 記事・詳細ページ | SSG | 日次ビルドで全件事前生成 + `fallback: 'blocking'`。正常ページに `revalidate` を置かない（404のみ `REVALIDATE_NOT_FOUND`）。パスは `staticPaths.ts` で列挙 |
| 一覧・アーカイブ | ISR | `revalidate` を設定する |
| TOP | ISR + client fetch | パーソナライズは client-side fetch |
| VOD | ISR | `getVodList`（カスタムエンドポイント）で1リクエスト化。`revalidate` は `REVALIDATE_DAILY` |

- ページファイルには必ずレンダリング方式をコメントで明記する

---

### ■ データフロー

```
WordPress API → lib/api → features（正規化） → components → pages
```

- **言語判定:** ACF `lang` フィールドを正とする（`detectLang`）
- **最終フィルタ:** `normalizePosts` / `mapWPPostToPost` 後の `m.lang` で行う

---

### Compact Instructions

コンテキスト圧縮時に必ず保持する情報：

- 変更済みファイルの一覧
- 実行中のタスクとその目的
- テストコマンド（`npm test` / `npm run lint` / `npm run lint:scss` / `npm run typecheck`）
- 未解決の問題・エラーの内容


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
