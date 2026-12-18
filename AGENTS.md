# KatsumaScore フロントエンド（AGENTS.md）

> v5.0 ― 2026年版。コードから読み取れない決定と理由だけを残し、コードの説明はコード内のコメント・JSDocへ移す
> 2026年12月18日

このファイルは、コードを読んでも分からないこと（設計上の決定、その理由、過去の障害、運用ルール、検査コマンド）だけを書く。フォルダ構成やコンポーネントの一覧はコードと `docs/FEATURE_LIST.md` を見る。ここに書くとすぐ古くなるため。

このプロジェクトはWordPressテーマの移植ではなく、Next.js（Pages Router）で再設計したフロントエンドである。

## 確認コマンド

変更後は次を実行し、結果を報告する。実行できなかったものは理由とともに書く。

- `npm run lint`：ESLint。下の「Lintが検査するルール」はここで落ちる
- `npm run lint:scss`：stylelint
- `npm run typecheck`：`next typegen` のあと `tsc --noEmit`。`tsc --noEmit` だけだと、`next-env.d.ts` が無い環境で画像モジュールの型解決に失敗する
- `npm run test:wp-schema`：WordPress RESTスキーマの欠損値テスト
- `npm run test:ssg`：SSGのパス・キャッシュ・ページのテスト
- UIを変えたときは `npm run build-storybook` も通し、Storybookで表示を確かめる

`npm test` というスクリプトは無い。

クラウドのセッションでは、`.claude/hooks/on-stop.sh`（Stop フック）がターンの終わりに同じ確認を実行し、失敗すると作業に戻す。プロンプトの指示は会話の圧縮で消えることがあり、必ず走らせたい確認はフックにするため。3回続けて失敗するとフックは止めなくなるので、失敗が残ったら報告に書く。手元のセッションでは実行しない（フックはサンドボックスの外で動くため）。確認コマンドを変えたら、フックの `check` 関数も合わせる。

## コード内ドキュメント（コメント・JSDoc）

設計の説明はこのファイルではなくコードの近くに書く。エージェントも人も、まず触るコードを読むため、理由がそこにあれば守られやすく、コードと一緒に更新される。

- 言語は日本語。識別子・製品名・ツールの指示（`// eslint-disable-next-line ...` など）は元の表記のまま。
- `export` する関数・コンポーネント・hooks、他から参照されるローカル関数には、直前にJSDoc（`/** ... */`）を書く。内容は、何をするか、引数と戻り値の意味、単位、`null` や空配列を返す条件、優先順位やデフォルトなど呼び出し側が誤用しやすい点。
- 型・Props型のフィールドは、名前だけで意味や欠損時の扱いが分からないときにJSDocを付ける（例：WordPressで未設定なら `undefined` になる、など）。
- 分岐・フォールバック・回避策・一見不要に見えるコードには、その理由を `//` で書く。過去の障害が理由なら、障害の内容と関連ドキュメント（`docs/develop/...` やIssue番号）を添える。条件式の言い換えは書かない。
- モジュールの役割はファイル先頭のブロックコメントにまとめてよい。
- このファイルや `.claude/rules/` のルールを守るために書いたコードには、ルール名を添えると後から理由を辿れる（例：`// SPファーストDOM：PCではCSSで右列へ移す`）。
- コードを変えたら、同じ変更でコメントとJSDocも実装に合わせる。古いコメントは無いより悪い。
- 既存コードへの一括の後付けはしない。触ったコードから整える。

## GitHub運用

- PRのタイトルと本文は日本語で書く。タイトルは `feature:` または `bug:` で始め、日本語で要約する（例：`feature: PostCard コンポーネントを追加`）。
- PRには `patch`・`minor`・`major` のどれか1つのラベルを付ける。マージ時に共通ワークフロー `release-tag` が、`major` なら1桁目、`minor` なら2桁目、`patch` なら3桁目を上げる。ラベルなしも3桁目が上がるが、付け忘れと区別するため `patch` を付ける。複数あると `major`、`minor`、`patch` の順に優先される。マージ後に付けても打たれたタグは変わらないので、マージ前に付ける。どれにするか決められないときは利用者に確認する。
- PRのテンプレートとチェックボックスは `create-pr` スキルが埋める。

## ドキュメントの更新先

- ページ・APIエンドポイント・コンポーネント・lib関数・hooks・型・翻訳ファイルを追加、削除、別レイヤーへ移動したときは、同じコミットで `docs/FEATURE_LIST.md` の該当節を更新する。機能の一覧はこのファイルではなくFEATURE_LISTが正本のため。
- OpenNext / Cloudflare Workersの障害、再現結果、原因、回避策、バージョン変更、上流Issue・PRの状況は、すべて [`docs/develop/opennext_pages_router_custom_404.md`](docs/develop/opennext_pages_router_custom_404.md) に追記する。記録が分散すると同じ調査を繰り返すため。READMEには詳細を書かず、この記録へのリンクだけを置く。
- `docs/` の構成（`features/`・`develop/`・`idea/`・`archive/`）は [`docs/README.md`](docs/README.md) を見る。
- `docs/` にドキュメントを追加・削除・大幅に書き直したら、Obsidian Vault側の `../obsidian/katsumascore-front/_関連マップ.md`（リポジトリ横断なら `../obsidian/_横断マップ.md`）も更新する。Vaultはこのリポジトリの外にあり、クラウドセッションには無い。その場合は更新が必要なことを報告に書く。

## コンポーネントの配置

レイヤーと責務：

| レイヤー | 置くもの | 制約 |
|---|---|---|
| `components/ui-parts` | 純粋UI（Score、Heading、Badgeなど） | propsを表示するだけ。state禁止。hooksは `useLocale()` などの読み取り専用だけ |
| `components/ui-layout` | 配置・骨格（Header、Footer、Sidebarなど） | ロジック・データ依存禁止。`children` で構成する |
| `components/ui-section` | 意味を持つUIのまとまり（PostList、PostSectionなど） | state・副作用禁止。hooksは `useLocale()` などの読み取り専用だけ。データはpropsで受け取る |
| `components/ui-home` | Homeページ専用のUI | ロジック・hooks禁止。HomeTemplateからだけ参照する |
| `components/features` | hooks・state・ドメイン知識を持つ機能 | ui-parts・ui-sectionを組み合わせる |
| `components/templates` | 画面構造 | すべて `PageLayout` でラップする（Header・Footerを含むため） |
| `components/docs`・`components/typography` | Storybook専用の仕様書 | |

迷ったら順に判断する：state・副作用・propsを書き換える処理を持つなら features、意味のあるまとまりなら ui-section、配置・骨格なら ui-layout、それ以外は ui-parts。

- 1ディレクトリに置くコンポーネントは1つだけ。子コンポーネントは同じディレクトリに置かず、上の基準で適切なレイヤーへ移す。依存の向きと責務がディレクトリから読めるようにするため。
- 見た目の差分は `variant="grid"` のようなpropではなく、コンポーネントの構造で表す。Post系は PostCard（最小UI）→ PostVariants（レイアウト差分）→ PostList（配置）→ PostSection（意味と余白）→ Template（画面）に分ける。
- コンポーネントの中で `fetch` しない。データは pages の `getStaticProps` で取得して正規化し、propsで渡す。クライアント側で取る必要があれば、`src/libs` のカスタムhook（例：`useCategoryPagedPosts`）から `src/pages/api` のAPIルートを呼ぶ。
- どこからもimportされていないファイルは削除する。残すなら、ファイル先頭に理由を書く。
- 詳細は [`.claude/rules/src/components.md`](.claude/rules/src/components.md) と、その配下のルールを見る。

## レイアウト

- 余白は親が管理し、子コンポーネントはmarginを持たない。置く場所によって余白が変わり、再利用できなくなるため。
- DOMの順序はSPでの表示順に合わせ、PCでの並び替えはCSS（`grid-column`・`grid-row`・`order`）だけで行う。`display: none` でSP用とPC用のDOMを二重に持たない。中身が二重管理になり、片方だけ直す事故が起きるため。

## スタイリング

技術の使い分け：

| 対象 | 使うもの |
|---|---|
| pages・ui-layout・templates | Tailwindのみ（`.scss` を作らない） |
| ui-parts | Tailwind。装飾だけ最小限のSCSSを許可 |
| ui-section・ui-home・features | コンポーネントスコープのSCSS。features ではTailwindの余白・レイアウトクラスを使わない（ロジックとレイアウトが複雑になりやすく、1か所にまとめるため） |

- Tailwindの余白はデザイントークンの `0 / 1 / 2 / 3 / 4 / 5 / 6 / 8 / 10 / 12` だけを使う。デザインの値がトークンに無ければ、最も近い値に丸める（14px→`p-3`、18px→`p-4`、28px→`p-6`、36px→`p-8`）。
- 色はCSS変数で指定する（例：`bg-[var(--color-footer)]`）。`bg-blue-500` のようなTailwindの既定色は使わない。CSS変数の値はHEXで定義し、透明度が必要なときだけ `rgba()` を使う。
- ブレークポイントは `globals.css` の `@theme` で一元管理し、レスポンシブはTailwindの `sm:`・`md:`・`lg:` で書く。SPファーストで `min-width` を使う。
- `globals.css` にクラスセレクターを書かない。コンポーネントのSCSSに書く。
- font-weightは400・500・700の3つだけ。見出しのKaisei Tokuminは可変フォントが無く、太さを1つ増やすごとに全ページ共通のCSSが約31KB（圧縮後）増えるため、400と700だけを読み込んでいる。600や900は書体によって700になったりならなかったりして、見た目がそろわない。新しい太さが必要なら、`src/pages/_app.tsx` の next/font 指定とCSSの増加量を確かめてから決める。
- `globals.css` の `--color-*`・`--font-*`・`--font-size-*` を変えたら、`src/components/typography/Typography/Typography.tsx` の対応する配列（`brandColors`・`surfaceColors`・`textAndFeatureColors`・`serviceColors`・`fontEntries`・`fontSizeEntries`）も同期する。Storybookのトークン一覧がこの配列から作られ、自動では追従しないため。
- 詳細は [`.claude/rules/styling.md`](.claude/rules/styling.md) を見る。

## Lintが検査するルール

次はESLint・stylelintがエラーにするので、ここでは理由だけを残す。例外が必要なら、`eslint-disable` に理由のコメントを添える。

- 関数はArrow関数で書く（`function` 宣言・関数式は不可）。
- `any` を使わない。
- コンポーネント内で `fetch` しない。
- HEXカラー、font-size、font-familyを直書きしない（トークンを使う）。
- 余白の任意値（`p-[14px]` など）とブレークポイント値を直書きしない。
- `variant` でレイアウトを切り替えない。PostSectionからPostCardを直接使わない。PostListに見出しを持たせない。
- font-weightは400・500・700だけ（TSXはESLint、SCSSはstylelint）。
- UIの文言は `i18n.ts` を通す（`no-hardcoded-i18n`。今は警告）。

Lintが検査しないので、自分で守るもの：

- ページ遷移は `next/link` の `<Link>`、画像は `next/image` の `<Image>` を使う。
- `style` propは、featuresから値として受け取る場合だけ使う。
- ネストした三項演算子、`if`・`else if` の連鎖、`switch` を使わない。単純な三項演算子と1回の `if / else` だけにする。分岐が増えるなら、対応表（オブジェクト）や関数に分ける。

## データとWordPress

- WordPressのREST応答をUIへ直接渡さない。`src/libs/api/wordpress` で取得し、正規化したデータだけをコンポーネントへ渡す（`post.title.rendered` ではなく `normalizedPost.title`）。WordPress側の構造変更をlibsだけで吸収するため。
- 正規化したデータは、`null` や欠損があるものとして扱う。
- 記事の言語は、ACFの `lang` フィールドを正とする（`detectLang`）。Polylangは使わない。RESTの `?lang=` はWordPress側で無視されることがあるので、一覧・詳細の最終的な言語の切り分けは、`normalizePosts` / `mapWPPostToPost` の後の `m.lang` で行う。
- `src/libs/api/wordpress/schema.ts` のACFフィールドを追加・変更するときは、実際のREST応答で未設定値が `undefined`・`null`・`false`・`""`・`[]` のどれになるかを確かめる。`z.string().optional()` は `null` と `false` を通さない。過去に、`rating` が未設定で `false` / `null` になり、`WPPostSchema` の失敗でTOPページから記事が消えた。未設定の補助フィールドは、そのフィールドだけを `undefined` に正規化する。必要な値の不正まで通さない。変更したら `tests/unit/wp-post-schema.test.ts` に正常値と未設定値のケースを足し、`npm run test:wp-schema` を通す（PRのCIでも実行される）。

## URL

- WordPress固定ページの親子関係は公開URLに反映する。正規URLは `/{locale}/{親slug}/{子slug}` で、祖先が複数あれば階層をすべて保つ（例：`/ja/featured-article/the-lord-of-the-rings-trilogy`）。
- 旧フラットURLから正規URLへは **301** で転送する。Next.jsの `permanent: true` は308になるので代用しない。canonical・OG URL・サイト内リンクも正規URLにそろえる。季節レビューなど専用ルートがあるページは、その既存の正規化ルールを優先する。
- 一覧のページ送りはクエリ `?p=N` で表し、`/p/N` を使わない。両方が200を返すとSearch Consoleで重複コンテンツになり、実際に genre / tag で起きた。詳細は [`.claude/rules/src/pages.md`](.claude/rules/src/pages.md) を見る。

## レンダリング方式

| ページ | 方式 |
|---|---|
| 固定ページ・LP・特集 | SSG（`getStaticProps`） |
| 記事・詳細 | SSG。日次ビルドで全件を事前生成し、`fallback: 'blocking'`。パスは `src/libs/api/wordpress/staticPaths.ts` で列挙する。正常ページに `revalidate` を置かない（404だけ `REVALIDATE_NOT_FOUND`） |
| 一覧・アーカイブ | ISR（`revalidate` を設定。値はページごとに決め、既定は60秒） |
| TOP | ISR。パーソナライズはクライアント側で取得 |
| VOD | ISR。`getVodList`（カスタムエンドポイント）で1リクエストにまとめ、`revalidate` は `REVALIDATE_DAILY` |

- ページファイルには、レンダリング方式をコメントで書く。
- SSR（`getServerSideProps`）は、sitemapなど、どうしても必要なものに限る。パフォーマンス上の理由から、他のページへ広げない。

## i18n

今はフェーズ1（コンポーネント単位）で運用している。頻出語を共通化するのは、実際の重複を観測してからにする。最初から共通辞書を設計しすぎないため。

- メッセージはコンポーネント配下の `i18n.ts` に `as const` で定義し、`ja` と `en` の両方のキーを書く。キーは意味ではなくUIの構造で付ける（`logo.alt`、`cta.watch`）。
- 文言は `t(messages, ['cta', 'watch'], locale)` のようにパス配列で取り出し、`locale` は `useLocale()` から得る。訳が無いと `t` が `console.warn` を出す。
- Storybookでは全Storyに `I18nProvider` が適用されている。ツールバーで言語を切り替えられ、言語を固定するStoryは `globals: { locale: 'en' }` で指定する。
- 詳細は [`.claude/rules/src/components/i18n-implementation.md`](.claude/rules/src/components/i18n-implementation.md) と [`.claude/rules/src/components/i18n.md`](.claude/rules/src/components/i18n.md) を見る。

## Storybook

StorybookはUIの仕様書として扱う。表示確認だけで済ませず、崩れやすい入力を必ず載せる：LongTitle、NoImage、MixedData、Dense（10件以上）、Extreme（20件以上）。詳細は [`.claude/rules/storybook.md`](.claude/rules/storybook.md) を見る。

## 詳細ルールの場所

Claude Codeは、扱うファイルに当てはまる `.claude/rules/` のファイルを自動で読み込む。Codexなど他のエージェントは自動で読まないので、変更するディレクトリに当てはまるファイルを作業前に読む。

- `src/components/**`：[`components.md`](.claude/rules/src/components.md)、[`config.md`](.claude/rules/src/components/config.md)、[`i18n.md`](.claude/rules/src/components/i18n.md)、[`i18n-implementation.md`](.claude/rules/src/components/i18n-implementation.md)、PostPageは [`postpage.md`](.claude/rules/src/components/ui-section/postpage.md)
- `src/libs/**`：[`libs.md`](.claude/rules/src/libs.md)
- `src/pages/**`：[`pages.md`](.claude/rules/src/pages.md)、APIルートは [`api.md`](.claude/rules/src/pages/api.md)
- `src/types/**`：[`types.md`](.claude/rules/src/types.md)
- `src/**` のスタイル：[`styling.md`](.claude/rules/styling.md)
- `.storybook/**`：[`storybook.md`](.claude/rules/storybook.md)

## 権限（.claude/settings.json）

一度間違えると戻せない操作は、`.claude/settings.json` の deny ルールで止めている。秘密値のファイルを読む、未コミットの変更を消すgit操作、force push、PRのマージ、`wrangler secret put` / `delete`が対象。deny ルールはauto modeの判定より先に効き、会話が圧縮されても消えないため。

- deny に足すのは、取り消せない操作だけにする。コードの誤りのように戻せるものは足さない。
- Bashのルールはコマンドの文字列しか見ないので、別の書き方なら通る。ルールがあっても、このファイルの禁止事項は守る。
- 承認で増えた allow ルールは、各自の `.claude/settings.local.json`（git管理外）に置き、リポジトリに入れない。具体的な allow ルールはauto modeの判定を素通りさせるため。
- `.claude/hooks/` と `.claude/settings*.json` は Edit を deny にしている。Claude が確認やルールを自分で緩められないようにするため。変えるときは利用者が編集するか、一時的に deny を外す。

## コンテキスト圧縮時に残す情報

- 変更したファイルの一覧
- 実行中のタスクとその目的
- 確認コマンドの結果と、未解決のエラー

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
