# KatsumaScore フロントエンド 機能一覧

> v1.2 ― 2026年11月7日（固定ページの親子URLとSEO情報を反映）

---

## 目次

1. [ページ一覧](#1-ページ一覧)
2. [API エンドポイント](#2-api-エンドポイント)
3. [コンポーネント一覧](#3-コンポーネント一覧)
4. [ライブラリ関数](#4-ライブラリ関数)
5. [Hooks](#5-hooks)
6. [型定義](#6-型定義)
7. [i18n](#7-i18n)
8. [スタイリング・デザイントークン](#8-スタイリングデザイントークン)
9. [Storybook](#9-storybook)

---

## 1. ページ一覧

### 1.1 基本ページ

| ルート | ファイル | レンダリング | 説明 |
|--------|----------|------------|------|
| `/` | `pages/index.tsx` | ISR + Client fetch | ホームページ。パーソナライズはCSR |
| `/top` | `pages/top.tsx` | ISR | トップページ |
| `/about` | `pages/about.tsx` | SSG | About ページ |
| `/contact` | `pages/contact.tsx` | SSG | Contact フォーム |
| `/featured` | `pages/featured.tsx` | ISR | 特集ページ |
| `/privacy-policy` | `pages/privacy-policy.tsx` | SSG | プライバシーポリシー |
| `/search` | `pages/search.tsx` | CSR | 検索結果ページ |
| `/404` | `pages/404.tsx` | SSG | 404 エラーページ |

### 1.2 コンテンツアーカイブ

| ルート | ファイル | レンダリング | 説明 |
|--------|----------|------------|------|
| `/movie` | `pages/movie/index.tsx` | ISR | 映画一覧 |
| `/movie/page/[page]` | `pages/movie/page/[page].tsx` | ISR | 映画一覧ページング |
| `/anime` | `pages/anime/index.tsx` | ISR | アニメ一覧 |
| `/anime/page/[page]` | `pages/anime/page/[page].tsx` | ISR | アニメ一覧ページング |
| `/drama` | `pages/drama/index.tsx` | ISR | ドラマ一覧 |
| `/drama/page/[page]` | `pages/drama/page/[page].tsx` | ISR | ドラマ一覧ページング |

### 1.3 動的詳細ページ

レンダリングが SSG の詳細ページは日次ビルドで全件を事前生成する。未生成のパスは `fallback: 'blocking'` で初回アクセス時に生成する。正常ページは `revalidate` なし、404 のみ `REVALIDATE_NOT_FOUND`（60秒）で再検証する。パス列挙は `src/libs/api/wordpress/staticPaths.ts`。

| ルート | ファイル | レンダリング | 説明 |
|--------|----------|------------|------|
| `/movie/[slug]` / `/anime/[slug]` / `/drama/[slug]` | `pages/{movie,anime,drama}/[slug].tsx` | SSG | 記事詳細。正規カテゴリと ACF `lang` に一致するパスだけ事前生成。VOD関連記事と配信情報の基準日（JST）は生成時に確定 |
| `/[slug]` | `pages/[slug].tsx` | SSG | WP固定ページ。ACF description優先のSEO情報を出力。子ページの旧フラットURLはblocking時に親子URLへ301転送 |
| `/[...pagePath]` | `pages/[...pagePath].tsx` | SSG | WP固定ページの親子階層を保持する正規URL（例: `/ja/featured-article/{slug}`）。事前生成はjaのみ、enはblocking生成。既存の専用季節レビュールートを優先 |
| `/actor/[slug]` | `pages/actor/[slug].tsx` | ISR | 配役詳細 |
| `/company/[slug]` | `pages/company/[slug].tsx` | SSG | 企業詳細 |
| `/franchise/[slug]` | `pages/franchise/[slug].tsx` | SSG | フランチャイズ詳細 |
| `/person/[slug]` | `pages/person/[slug].tsx` | SSG | 人物詳細（人物辞典。Person / FAQPage JSON-LD 出力） |

### 1.4 分類別ページ

| ルート | ファイル | レンダリング | 説明 |
|--------|----------|------------|------|
| `/genre/[slug]` | `pages/genre/[slug]/index.tsx` | ISR | ジャンル一覧 |
| `/genre/[slug]?p=N` | `pages/genre/[slug]/p/[p].tsx` | ISR | ジャンル一覧ページング。正規URLは `?p=N`（middleware が内部で `/p/N` へ rewrite）。旧 `/p/N` は 301 |
| `/tag/[slug]` | `pages/tag/[slug]/index.tsx` | ISR | タグ一覧 |
| `/tag/[slug]?p=N` | `pages/tag/[slug]/p/[p].tsx` | ISR | タグ一覧ページング。正規URLは `?p=N`（middleware が内部で `/p/N` へ rewrite）。旧 `/p/N` は 301 |

### 1.5 季節レビュー

| ルート | ファイル | レンダリング | 説明 |
|--------|----------|------------|------|
| `/seasonal-reviews` | `pages/seasonal-reviews/index.tsx` | ISR | 季節レビュー一覧（`seasonal_review` CPT 優先・固定ページへフォールバック。並び順は ACF `sort_key`） |
| `/seasonal-reviews/[slug]` | `pages/seasonal-reviews/[slug].tsx` | SSG | 季節レビュー詳細（`seasonal_review` CPT 優先・固定ページへフォールバック。収録作品リストを描画） |
| `/seasonal-anime-and-dramas-reviews` | `pages/seasonal-anime-and-dramas-reviews/index.tsx` | ISR | 季節アニメ＆ドラマレビュー一覧 |
| `/seasonal-anime-and-dramas-reviews/[slug]` | `pages/seasonal-anime-and-dramas-reviews/[slug].tsx` | SSG | 季節アニメ＆ドラマレビュー詳細 |

### 1.6 VOD・劇場公開関連ページ

| ルート | ファイル | レンダリング | 説明 |
|--------|----------|------------|------|
| `/vod` | `pages/vod/index.tsx` | ISR | VOD サービス一覧 |
| `/vod/[slug]` | `pages/vod/[slug]/index.tsx` | SSR | VOD サービス詳細（在庫リアルタイム取得） |
| `/vod/[slug]/page/[page]` | `pages/vod/[slug]/page/[page].tsx` | SSR | VOD 配信記事ページング |
| `/vod-release` | `pages/vod-release/index.tsx` | ISR | VOD配信情報（週次まとめ記事）アーカイブ |
| `/vod-release/[slug]` | `pages/vod-release/[slug].tsx` | SSG | VOD配信情報 詳細（Article / BreadcrumbList JSON-LD 出力） |
| `/theater-release` | `pages/theater-release/index.tsx` | ISR | 劇場公開情報（週次まとめ記事）アーカイブ |
| `/theater-release/[slug]` | `pages/theater-release/[slug].tsx` | SSG | 劇場公開情報 詳細（Article / BreadcrumbList JSON-LD 出力） |
| `/now-showing` | `pages/now-showing/index.tsx` | ISR | 劇場公開中の作品一覧（WP `/v1/theater-list` で全件取得し、ソート・絞り込み・ページングはクエリを見てクライアント側で実行）。劇場公開情報は**日本語のみ**の運用のため記事は常に `lang=ja`（TOP のセクションは ja のみ）。canonical は各ロケールの自己参照 |

### 1.7 Sitemap

| ルート | ファイル | 説明 |
|--------|----------|------|
| `/sitemap.xml` | `pages/sitemap.xml.tsx` | クライアント側サイトマップ |
| `/server-sitemap.xml` | `pages/server-sitemap.xml.tsx` | サーバー側サイトマップ |

---

## 2. API エンドポイント

| エンドポイント | ファイル | 用途 |
|---------------|----------|------|
| `GET /api/hello` | `pages/api/hello.ts` | ヘルスチェック |
| `GET /api/search` | `pages/api/search.ts` | 記事検索（WP REST プロキシ） |
| `GET /api/actor-works` | `pages/api/actor-works.ts` | 配役関連作品取得 |
| `GET /api/high-score` | `pages/api/high-score.ts` | 高スコア投稿取得 |
| `GET /api/category-filter-posts` | `pages/api/category-filter-posts.ts` | カテゴリフィルタ投稿取得 |
| `POST /api/revalidate` | `pages/api/revalidate.ts` | ISR Webhook（WordPress から呼び出し） |
| `GET /media/*`（rewrite 先 `/api/media/*`） | `pages/api/media/[...path].ts` | WP の画像（`/wp-content/uploads/`）を `X-Origin-Secret` 付きで取得して返す。cms のホスト名を公開側へ出さない。画像拡張子・安全なパスのみ許可。`?w=<幅>`（許可幅のみ）があれば Cloudflare Images バインディングで WebP に縮小して返す（縮小不可時は原画像） |

---

## 3. コンポーネント一覧

### 3.1 ui-parts（純粋 UI・21 コンポーネント）

ロジック禁止。props の値を表示するのみ。

| コンポーネント | パス | 説明 |
|--------------|------|------|
| `Badge` | `components/ui-parts/Badge` | ラベル表示 |
| `Breadcrumb` | `components/ui-parts/Breadcrumb` | パンくずリスト UI |
| `CTAButton` | `components/ui-parts/CTAButton` | Call-to-Action ボタン |
| `HeaderNav` | `components/ui-parts/HeaderNav` | ヘッダーナビゲーション |
| `HighlightText` | `components/ui-parts/HighlightText` | テキストハイライト（XSS 安全） |
| `PostCard` | `components/ui-parts/PostCard` | 記事カード（Container / Body / Media / RankBadge / Skeleton） |
| `RatingBadge` | `components/ui-parts/RatingBadge` | レーティング（映倫の年齢区分）バッジ。ja / en でラベル・補足を出し分け |
| `Score` | `components/ui-parts/Score` | スコア表示（1〜5） |
| `ScoreHexBadge` | `components/ui-parts/ScoreHexBadge` | 六角形スコアバッジ |
| `SearchResultItem` | `components/ui-parts/SearchResultItem` | 検索結果 1 件表示 |
| `SeasonalWorkCard` | `components/ui-parts/SeasonalWorkCard` | 季節まとめの作品カード（あらすじ＋配信サービス＋検索語ハイライト） |
| `ShareButtons` | `components/ui-parts/ShareButtons` | ソーシャルシェアボタン |
| `VideoEmbed` | `components/ui-parts/VideoEmbed` | YouTube / 動画埋め込み |
| `VodDots` | `components/ui-parts/VodDots` | VOD 配信状態インジケータ |
| `VodLink` | `components/ui-parts/VodLink` | VOD 配信リンク |
| `VodMenuItem` | `components/ui-parts/VodMenuItem` | VOD メニューアイテム |
| `Affiliate` | `components/ui-parts/Affiliate` | アフィリエイト広告（Admax / Geo / Tsutaya / Accesstrade[Hulu・Wowow]） |
| `SayoFaceButton` | `components/ui-parts/SayoFaceButton` | サヨ：カードに重ねる顔つきの「要約」ボタン |
| `SayoBubble` | `components/ui-parts/SayoBubble` | サヨ：吹き出し（サヨ／利用者） |
| `SayoChoice` | `components/ui-parts/SayoChoice` | サヨ：ノベル画面の選択肢 |
| `SayoDeepButton` | `components/ui-parts/SayoDeepButton` | サヨ：「詳しく知りたい」ボタン |

### 3.2 ui-layout（構造・4 コンポーネント）

ロジック禁止。children で構成。

| コンポーネント | パス | 説明 |
|--------------|------|------|
| `Container` | `components/ui-layout/Container` | コンテナレイアウト |
| `Footer` | `components/ui-layout/Footer` | フッター（多言語対応） |
| `Header` | `components/ui-layout/Header` | ヘッダー（多言語対応） |
| `Sidebar` | `components/ui-layout/Sidebar` | サイドバー |

### 3.3 ui-home（ホームページ専用・7 コンポーネント）

HomeTemplate からのみ参照。ロジック禁止。

| コンポーネント | パス | 説明 |
|--------------|------|------|
| `HomeCard` | `components/ui-home/HomeCard` | ホームカード |
| `HomeCardScrollList` | `components/ui-home/HomeCardScrollList` | カード横スクロールリスト |
| `HomeFeatured` | `components/ui-home/HomeFeatured` | 特集セクション |
| `HomeRanking` | `components/ui-home/HomeRanking` | ランキング表示 |
| `HomeCuratedPosts` | `components/ui-home/HomeCuratedPosts` | TOP キュレーション枠（kind: posts）。見出し + 説明文 + 記事の横スクロール |
| `HomeCuratedSeries` | `components/ui-home/HomeCuratedSeries` | TOP キュレーション枠（kind: series / franchise）。シリーズ見出し + 作品記事の横スクロール |
| `HomeRecommend` | `components/ui-home/HomeRecommend` | おすすめ表示 |
| `HomeVodFinder` | `components/ui-home/HomeVodFinder` | VOD 検索機能 |
| `HomeReleaseHighlight` | `components/ui-home/HomeReleaseHighlight` | 劇場公開・VOD配信情報の最新1件ずつのハイライト表示 |

### 3.4 ui-section（意味のある UI・31 コンポーネント）

props でデータを受け取る。読み取り専用 hooks（`useLocale` など）のみ許可。

| コンポーネント | パス | 説明 |
|--------------|------|------|
| `AdBanner` | `components/ui-section/AdBanner` | 広告バナー |
| `AdRental` | `components/ui-section/AdRental` | レンタル広告 |
| `CinemaCheck` | `components/ui-section/CinemaCheck` | 映画館チェック UI |
| `CinemaIntroduction` | `components/ui-section/CinemaIntroduction` | 映画館紹介 |
| `PostCard` (ImgLeft) | `components/ui-section/PostCard/PostCardImgLeft` | 記事カード（画像左） |
| `PostCard` (ImgOverlay) | `components/ui-section/PostCard/PostCardImgOverlay` | 記事カード（画像オーバーレイ） |
| `PostCard` (ImgTop) | `components/ui-section/PostCard/PostCardImgTop` | 記事カード（画像上） |
| `PostDate` | `components/ui-section/PostDate` | 投稿日時表示 |
| `PostDetailFranchises` | `components/ui-section/PostDetailFranchises` | 記事関連フランチャイズ |
| `PostContent` | `components/ui-section/PostPage/PostContent` | 記事本文 |
| `PostGoodPoint` | `components/ui-section/PostPage/PostGoodPoint` | おすすめポイント |
| `PostHero` | `components/ui-section/PostPage/PostHero` | 記事ヒーロー |
| `PostSection` | `components/ui-section/PostSection` | 投稿セクション |
| `ProductBlock` | `components/ui-section/ProductBlock` | 商品ブロック（WordPress ACF Gutenberg ブロック） |
| `Profile` | `components/ui-section/Profile` | プロフィール |
| `RelatedPosts` | `components/ui-section/RelatedPosts` | 関連記事 |
| `RelationPost` | `components/ui-section/RelationPost` | 関連投稿 |
| `SeasonalEntryList` | `components/ui-section/SeasonalEntryList` | 季節まとめの収録作品リスト（個別記事へのリンク＋一口メモ） |
| `StreamingVod` | `components/ui-section/StreamingVod` | ストリーミング配信情報 |
| `VodIntroduction` | `components/ui-section/VodIntroduction` | VOD 紹介 |
| `VodItem` | `components/ui-section/VodItem` | VOD アイテム |
| `VodLegend` | `components/ui-section/VodLegend` | VOD バッジ凡例（頭文字の意味を説明） |
| `VodPanel` | `components/ui-section/VodPanel` | VOD パネル |
| `SayoAskBox` | `components/ui-section/SayoAskBox` | サヨ：「何を観ようか迷ったら」の入口（候補ボタン・自由入力） |
| `SayoSummary` | `components/ui-section/SayoSummary` | サヨ：承認済み要約の表示 |
| `SayoSearchResults` | `components/ui-section/SayoSearchResults` | サヨ：探した結果の作品一覧 |
| `SayoPausedNotice` | `components/ui-section/SayoPausedNotice` | サヨ：停止中・上限・未参加の案内 |
| `SayoConsentTerms` | `components/ui-section/SayoConsentTerms` | サヨ：利用規約の項目（番号つきの一覧。折りたたみは同意画面の側） |
| `SayoConsentActions` | `components/ui-section/SayoConsentActions` | サヨ：同意画面の下部（同意のチェックボックス・「今はやめる」「同意して始める」） |
| `SayoNovelWindow` | `components/ui-section/SayoNovelWindow` | サヨ：ノベル画面のメッセージウィンドウ |
| `SayoShelf` | `components/ui-section/SayoShelf` | サヨ：ノベル画面の「棚」（作品カード列） |

### 3.5 features（ロジック・35 コンポーネント）

hooks / state 使用可。データ取得・整形を担当。

| コンポーネント | パス | 説明 |
|--------------|------|------|
| `AdRental` | `components/features/AdRental` | 広告レンタル（ロジック） |
| `Breadcrumbs` | `components/features/Breadcrumbs` | パンくずナビ |
| `CinemaCheck` | `components/features/CinemaCheck` | 映画館チェック（ロジック） |
| `GenreNav` | `components/features/GenreNav` | ジャンルナビゲーション（アイコン付き） |
| `HomeHero` | `components/features/HomeHero` | ホームヒーローセクション |
| `HomeShorts` | `components/features/HomeShorts` | 記事紹介ショート動画（クリックでモーダル再生）※TOPページでは一時的に非表示（HomeTemplate でコメントアウト中） |
| `OfficialSns` | `components/features/OfficialSns` | 公式 SNS 表示 |
| `Pagination` | `components/features/Pagination` | ページネーション（多言語対応） |
| `PickUpAndScore` | `components/features/PickUpAndScore` | 特選＋スコア表示 |
| `ListFilterBar` | `components/features/Post/ListFilterBar` | リストフィルターバー |
| `PostHeader` | `components/features/Post/PostHeader` | 投稿ヘッダー |
| `PostRankingItem` | `components/features/Post/PostRankingItem` | ランキングアイテム |
| `PostTitleMeta` | `components/features/Post/PostTitleMeta` | タイトル＋メタ（配役情報） |
| `PostsGroup` | `components/features/Post/PostsGroup` | 複数投稿グループ |
| `TableOfContents` | `components/features/Post/TableOfContents` | 目次自動生成 |
| `RelationPost` | `components/features/RelationPost` | 関連投稿（ロジック） |
| `ReviewSiteScores` | `components/features/ReviewSiteScores` | 外部レビューサイトスコア |
| `ScoreWithRank` | `components/features/ScoreWithRank` | スコア＋ランク（SS/S/A/B/C） |
| `Search` | `components/features/Search` | インクリメンタル検索（ヘッダードロップダウン） |
| `SearchBox` | `components/features/SearchBox` | 検索ボックス |
| `SeasonalWorkExplorer` | `components/features/SeasonalWorkExplorer` | 季節まとめの作品一覧（検索・配信サービス絞り込み・索引・カードグリッド） |
| `StreamingVod` | `components/features/StreamingVod` | ストリーミング配信（ロジック） |
| `VodMenu` | `components/features/VodMenu` | VOD メニュー |
| `SeoHead` | `components/features/seo/SeoHead` | SEO 用 `<head>` メタタグ |
| `SayoRoot` | `components/features/sayo/SayoRoot` | サヨ：表示・停止の環境変数（`NEXT_PUBLIC_SAYO_ENABLED`・`NEXT_PUBLIC_SAYO_PAUSED`）を適用する。日本語TOPと映画・アニメ・ドラマの一覧で、ページ本体を先に描き、サヨの処理を別に読み込む |
| `SayoConnectedProvider` | `components/features/sayo/SayoConnectedProvider` | サヨ：本番のクライアントをつないだ `SayoProvider`。本番の表示オンで遅延読み込みする |
| `SayoDevelopmentProvider` | `components/features/sayo/SayoDevelopmentProvider` | サヨ：開発者ツールのクライアント・表示設定を適用する。開発サーバーで遅延読み込みする |
| `SayoProvider` | `components/features/sayo/SayoProvider` | サヨ：参加状態・停止（`paused`）・初回同意・残り回数を管理し、要約や会話を開く |
| `SayoGate` | `components/features/sayo/SayoGate` | サヨ：表示してよいときだけ children を描く |
| `SayoCardAction` | `components/features/sayo/SayoCardAction` | サヨ：カードの action スロットに渡す「要約」ボタン |
| `SayoEntry` | `components/features/sayo/SayoEntry` | サヨ：入口（SayoAskBox を Provider につなぐ） |
| `SayoSummaryModal` | `components/features/sayo/SayoSummaryModal` | サヨ：要約・探した結果のモーダル |
| `SayoConversationLog` | `components/features/sayo/SayoConversationLog` | サヨ：ノベル画面で応答を受け取った往復を表示し、1件または全件をシート用・文でコピーする |
| `SayoNovelStage` | `components/features/sayo/SayoNovelStage` | サヨ：「詳しく知りたい」で開くノベル風の画面 |
| `SayoConsentModal` | `components/features/sayo/SayoConsentModal` | サヨ：はじめて使う人への利用規約の同意画面（`<details>` のパターン。規約を折りたたむ。`SayoProvider` の既定） |
| `SayoConsentDialog` | `components/features/sayo/SayoConsentDialog` | サヨ：はじめて使う人への利用規約の同意画面（`<dialog>` のパターン。`showModal()` で開き、規約を全文表示） |
| `DevToolsBox` | `components/features/devtools/DevToolsBox` | 開発者ツール（ローカル確認用。開発サーバーのときだけ `_app` から読み込む）。DEV ボタンとパネルのタブ。パネルの一覧は `DevToolsBox.config.ts` |
| `DevToolsChoice` | `components/features/devtools/DevToolsChoice` | 開発者ツール：選択肢から1つ選ぶ部品（ラジオ／プルダウン） |
| `SayoDevPanel` | `components/features/devtools/SayoDevPanel` | 開発者ツールのサヨ用パネル：データ源（UI確認のmock／API疎通確認）とUI確認シナリオを選ぶ |

### 3.6 templates（画面構造・12 テンプレート）

`PageLayout` でラップ必須。

| テンプレート | パス | 説明 |
|------------|------|------|
| `PageLayout` | `components/templates/PageLayout` | ページレイアウト基盤 |
| `HomeTemplate` | `components/templates/HomeTemplate` | ホームページ |
| `ListTemplate` | `components/templates/ListTemplate` | 映画 / アニメ / ドラマ / 劇場公開中 一覧（`filterOptionRows` でチップの行構成、`categoryLabel` でキッカーを差し替え可） |
| `PostDetail` | `components/templates/PostDetail` | 記事詳細 |
| `FranchiseTemplate` | `components/templates/FranchiseTemplate` | フランチャイズ詳細（Hero / CTA / Highlights / 作品一覧（種別ごとの見出し + `PostCardGrid`）/ スコア比較（`FranchiseScoreRanking`）/ Timeline） |
| `PersonTemplate` | `components/templates/PersonTemplate` | 人物詳細（映画をもっと楽しむための人物ページ: 基本情報 / 編集部解説 / 人物の魅力 / キャリア / 作風・演技・演出（+得意ジャンル+映画界での位置づけ） / 代表作品 / おすすめ作品 / 出演・監督作品 / FAQ） |
| `AboutTemplate` | `components/templates/AboutTemplate` | About ページ |
| `CompanyTemplate` | `components/templates/CompanyTemplate` | 企業ページ |
| `ContactTemplate` | `components/templates/ContactTemplate` | Contact フォーム |
| `PrivacyPolicyTemplate` | `components/templates/PrivacyPolicyTemplate` | プライバシーポリシー |
| `SearchResultTemplate` | `components/templates/SearchResultTemplate` | 検索結果 |
| `NotFoundTemplate` | `components/templates/NotFoundTemplate` | 404 ページ |

---

## 4. ライブラリ関数

### 4.1 WordPress API クライアント（`src/libs/api/wordpress/`）

| ファイル | 内容 |
|---------|------|
| `client.ts` | openapi-fetch ベースの WP REST API クライアント（fetch は `wpFetch` を使用） |
| `transport.ts` | WP 通信の共通入口 `wpFetch`。ビルド中（`WP_SSG_BUILD=1`）だけ同時4件制限・30秒タイムアウト・最大3回再試行・同一URL応答の共有を行う。実行時は呼び出し元の `signal` に従う。`WP_BUILD_TOKEN` 設定時は WP の REST 配下にだけ `x-build-token` を付与。`isStrictWpBuild` はトークン登録済みビルドで取得失敗を致命的にする判定。`WP_ORIGIN_SECRET` 設定時は `X-Origin-Secret` も付与し、JSON応答中の画像URLを `/media/` へ書き換える |
| `originSecret.ts` | `withOriginSecret`。`WP_ORIGIN_SECRET`（Workers の secret）がある環境だけ `X-Origin-Secret` を付ける。Worker から同一ゾーンの cms を取る通信には Cloudflare の Transform Rule が効かないため、アプリ側から送る |
| `mediaUrl.ts` | `rewriteMediaUrls`（WP応答JSON中の画像URLを `{NEXT_PUBLIC_SITE_URL}/media/` へ書き換え。`\/` エスケープ形も対応）、`toUploadsPath`（`/media/*` のパス検証）、`getMediaBaseUrl` |
| `imageSizes.ts` | `pickSizedImageUrl`。アイキャッチの `media_details.sizes` から、必要な幅以上で最小の縮小画像URLを選ぶ（トリミング済みサイズは除外）。`images.unoptimized` のため Next.js では縮小されず、`transform.ts` が `Post.imageSmall`（幅480px以上・カード用）/ `Post.imageMedium`（幅768px以上・ヒーロー用）に入れる。TOP（`homeStaticProps.ts`）のカードとヒーローで使用 |
| `responseCache.ts` | ビルド中の WP 応答キャッシュ（既定 256MiB 上限・成功応答のみ・メモリのみ） |
| `staticPaths.ts` | 詳細 SSG のパス列挙（`makeDetailStaticPaths` / `makePostStaticPaths` / `seasonalDetailStaticPaths`）。`X-WP-TotalPages` で全件取得し、件数不一致はトークン登録済みビルドで中止。`formatVodSnapshotDate` は生成時の JST 日付（YYYY-MM-DD） |
| `vodServices.ts` | `toVodServices`。ACF フィールド名 → `VodService` の純粋変換（ブラウザからも参照するため通信モジュールから分離） |
| `schema.ts` | API スキーマ定義 |
| `transform.ts` | レスポンス変換・正規化 |
| `lang.ts` | ACF `lang` フィールドによる言語判定ロジック |

**エンドポイント関数（`endpoints/`）**

| ファイル | 主要関数 | 説明 |
|---------|---------|------|
| `posts.ts` | `getPosts`, `getPostBySlug`, `getRelatedPosts`, `searchPosts` | 投稿取得 |
| `categoryList.ts` | `getCategoryList` | カテゴリ記事一覧専用カスタムエンドポイント（`/wp-json/v1/category-list`）。絞り込み・ソート・ページングをWP側のSQLで処理し1ページ分のみ取得する（従来の全件取得 約6.4秒 → 約0.5〜1.2秒） |
| `sitemapPosts.ts` | `getSitemapPosts` | サイトマップ専用の投稿取得。`_embed` を外し `_fields` を slug / categories / acf.lang 等に絞ることで、`per_page=100` でもタイムアウトしない（約7MB→約21KB）。取得失敗時は空配列ではなく `null` を返す |
| `pages.ts` | `getPage`, `getPageBySlug` | 固定ページ取得 |
| `categories.ts` | `getCategories`, `getCategoriesForArchiveResolve`, `getPostsByCategory` | カテゴリ取得 |
| `tags.ts` | `getTags`, `getPostsByTag` | タグ取得 |
| `genre.ts` | `getGenres`, `getPostsByGenre` | ジャンル取得 |
| `companies.ts` | `getCompanies`, `getCompanyBySlug` | 企業取得 |
| `persons.ts` | `getPersons`, `getPersonBySlug` | 人物取得 |
| `franchise.ts` | `getFranchises`, `getFranchiseBySlug` | フランチャイズ取得 |
| `vodTaxonomy.ts` | `getVodTermBySlug`, `getVodTerms` | VOD 分類取得 |
| `vodRelease.ts` | `getVodReleaseBySlug`, `getVodReleases` | VOD配信情報 CPT（`vod_release`）取得 |
| `theaterRelease.ts` | `getTheaterReleaseBySlug`, `getTheaterReleases` | 劇場公開情報 CPT（`theater_release`）取得 |
| `seasonalReview.ts` | `getSeasonalReviewBySlug`, `getSeasonalReviews` | 季節まとめ CPT（`seasonal_review`）取得 |
| `homeCurated.ts` | `getHomeCuratedCollections` / `parseHomeCuratedResponse` | TOP キュレーション枠（`/wp-json/v1/home-curated`）。ACF オプションページで選んだ枠を解決済みで返す。取得失敗・未設定は空配列 |
| `theaterList.ts` | `getTheaterList` | 劇場公開中の記事一覧専用カスタムエンドポイント（`/wp-json/v1/theater-list`）。ACF `cinema_info_filed.is_cinema_showing` で絞り込み、公開日順 / 新着 / 評価順のソートとページングをWP側で処理する。週次まとめ記事の `theater_release` CPT とは別物 |
| `vodList.ts` | `getVodList` | VOD 一覧専用カスタムエンドポイント（`/wp-json/v1/vod-list`）。フィルター・ソート・ページネーションをサーバー側で処理 |
| `personRelatedPosts.ts` | `getPostsByPersonId` | 人物の出演・監督作品一覧専用カスタムエンドポイント（`/wp-json/v1/posts-by-person`）。ACF post_object（`director` / `actors_filed.actor`）から記事を逆引き |

**共通仕様:**
- ベース URL: `process.env.WP_API_URL`
- 通信はすべて `transport.ts` の `wpFetch` を経由する
- 全リクエストに `_embed&acf_format=standard` を付与
- エラー時は `null` を返す（`try/catch`）

### 4.2 記事詳細データ構築（`src/libs/buildPostDetailFromWp/`）

WP API レスポンスから詳細ページ用データを組み立てる。

| ファイル | 内容 |
|---------|------|
| `buildPostDetail.ts` | メイン変換関数 |
| `acfScalars.ts` | ACF フィールド解析 |
| `titleMeta.ts` | タイトル・メタ情報 |
| `release.ts` | ACF `release` グループの正規化（話数 `episode_count` / シーズン `release_season`） |
| `creditsActors.ts` | 配役情報 |
| `goodPoints.ts` | おすすめポイント |
| `cinema.ts` | 映画館情報 |
| `officialSns.ts` | 公式 SNS |
| `reviewSiteScores.ts` | 外部レビュースコア |
| `streamingRental.ts` | ストリーミング・レンタル情報 |
| `vodIntroduction.ts` | VOD 紹介 |
| `postsGroup.ts` | 関連投稿グループ |
| `relationPostIds.ts` | 関連投稿 ID |
| `youtube.ts` | YouTube 情報 |

### 4.3 ページロード関数（`src/libs/`）

| 関数 | ファイル | 説明 |
|------|---------|------|
| `loadPostDetailPage` | `loadPostDetailPage.ts` | 記事詳細ページのデータロード |
| `getWpPagePath` | `wpPagePath.ts` | WP固定ページの祖先をたどって公開パスを生成。親の欠落・循環時は失敗させる |
| `loadGenreListPage` | `loadGenreListPage.ts` | ジャンル一覧ページのデータロード |
| `loadTagListPage` | `loadTagListPage.ts` | タグ一覧ページのデータロード |
| `loadCategoryListPage` | `loadCategoryListPage.ts` | カテゴリ一覧ページのデータロード |
| `loadVodArchivePage` | `loadVodArchivePage.ts` | VOD アーカイブページのデータロード |
| `loadNowShowingPosts` | `loadNowShowingPosts.ts` | 劇場公開中の作品一覧ページのデータロード（`/v1/theater-list` を公開日順で全件取得。日本語のみ） |

### 4.4 ユーティリティ関数（`src/libs/` / `src/utils/`）

| 関数 / ファイル | 説明 |
|---------------|------|
| `homeStaticProps.ts` | ホームページ静的 props 生成 |
| `sayoAssets.ts` | サヨの立ち絵・顔アイコンの場所 |
| `api/sayoChat.ts` / `api/sayoChat.schema.ts` | サヨの本番クライアント（`createSayoChatClient` / `sayoChatClient`）。対象ページから ai-chat の `/api/chat/*` を呼び、zod で検証する |
| `sayoConversation.ts` | ノベル画面の会話をシート用10列または文に整える。未開示のネタバレは履歴と同じ案内を使う |
| `sayoInput.ts` | サヨの入力がUnicodeコードポイントで200文字を超えるか判定する |
| `sayoChatError.ts` | サヨの取得の失敗（`SayoChatError`）と、失敗の種類の取り出し |
| `sayoConsent.ts` | サヨの利用規約への同意を localStorage に保存・読み込み（規約の版だけを保存。使えないときはメモリ） |
| `focusTrap.ts` | モーダル内に Tab のフォーカスを閉じ込める（サヨの要約モーダル・同意画面） |
| `devtools/devToolsStore.ts` | 開発者ツールの設定ストア（`localStorage`）。開発サーバー以外では保存値を読み書きせず、常に既定値を返す |
| `releaseWorks.ts` | 週次まとめ記事（theater_release / vod_release）本文から作品リストを抽出 |
| `getStaticGenres.ts` | ジャンル静的パス生成 |
| `listFilters.ts` | リストフィルタロジック |
| `nowShowingFilters.ts` | 劇場公開中一覧のクエリ解釈とクライアント側の絞り込み・並べ替え |
| `buildVodFinderItems.ts` | VOD 検索アイテム構築 |
| `scoreDisplay.ts` | スコア表示ロジック |
| `rating.ts` | レーティング（映倫の年齢区分）のスラッグ定義と正規化（`parseRating`） |
| `searchRelevance.ts` | 検索スコアリング |
| `route.ts` | ルーティングユーティリティ |
| `nextLinkLocale.ts` | Next.js Link 言語対応 |
| `publicAssetUrl.ts` | 公開アセット URL 生成 |
| `toc.ts` | 目次（TableOfContents）生成 |
| `vod.ts` | VOD 関連ユーティリティ |
| `vodPathToWpSlug.ts` | VOD パス → WP スラッグ変換 |
| `seasonalReviewParent.ts` | 季節レビュー親スラッグ解決（移行前の固定ページ用。CPT移行完了後に削除予定） |
| `seasonalReview.ts` | 季節まとめ（`seasonal_review`）の正規化・並び替え（`normalizeSeasonalReview` / `sortSeasonalReviews`） |
| `seasonalReviewIndex.ts` | 季節まとめ一覧の組み立て（CPT＋移行前の固定ページを統合。一覧ページと TOP の特集枠で共有） |
| `seasonalWorks.ts` | 季節まとめ固定ページの本文 HTML から作品を抽出（`extractSeasonalWorks` / `collectVodFilters`） |
| `wpMockMode.ts` | WP モックモード制御 |
| `formatDate.ts` (utils) | 日付フォーマット |
| `normalizePost.ts` (utils) | 投稿データ正規化（`normalizePosts` / `mapWPPostToPost`） |
| `ranking.ts` (utils) | スコア → ランク変換（`getScoreRank`: 1〜5 → C/B/A/S/SS） |
| `theaterListItemToPost.ts` (utils) | `/v1/theater-list` のレスポンス1件を表示用 `Post` へ変換 |
| `toSerializableValue.ts` (utils) | `getStaticProps` 用シリアライズ変換 |
| `franchisePosts.ts` | `groupFranchisePostsByType` / `rankFranchisePostsByScore` — フランチャイズ詳細の作品一覧を種別（映画・アニメ・ドラマ）ごとに分け、スコア比較用にスコア順へ並べる |
| `actorWorks.ts` | `fetchActorWorks` — キャストの出演作品を `/api/actor-works` 経由で取得（コンポーネントから直接 fetch しないための窓口） |

### 4.5 キャッシュ（`src/libs/cache/`）

| ファイル | 説明 |
|---------|------|
| `version.ts` | キャッシュバージョン管理 |
| `prerenderedPagesCache.ts` | OpenNext R2 キャッシュの互換層。Next 16.3 以降の Pages 実行時キーで miss したとき、ビルド時のパスキーへフォールバックする（`open-next.config.ts` で使用） |

### 4.6 画像配信（`src/libs/media/`）

| ファイル | 内容 |
|---------|------|
| `imageWidths.ts` | 縮小を許可する幅（`MEDIA_DEVICE_SIZES` / `MEDIA_IMAGE_SIZES`。`next.config` の `deviceSizes` / `imageSizes` と共通）と `parseMediaWidth`（クエリ `w` の検証） |
| `imageLoader.ts` | `next/image` のカスタムローダー（`images.loaderFile`）。自サイトの `/media/*` にだけ `?w=<幅>` を付ける。静的画像・外部画像は URL を変えない |
| `resizeMediaImage.ts` | `resizeMediaImage`。`/api/media` で Cloudflare Images バインディング（`env.IMAGES`）により WebP（品質75）へ縮小。変換不要と変換不可を区別し、変換不可時の原画像は `no-store` で返す |

---

## 5. Hooks

| Hook | ファイル | 説明 |
|------|---------|------|
| `useHighScorePosts` | `src/hooks/useHighScorePosts.ts` | 高スコア投稿データ取得（Client fetch） |
| `useExternalLinks` | `src/hooks/useExternalLinks.ts` | 記事本文内の外部ドメインリンクへ `target="_blank"` / `rel="noopener"` と別窓アイコン（CSS）を自動付与 |
| `useLayout` | `src/hooks/useLayout.ts` | レイアウト状態管理 |
| `useCategoryFilterPosts` | `src/libs/useCategoryFilterPosts.ts` | カテゴリフィルタ投稿取得 |
| `useCategoryPagedPosts` | `src/libs/useCategoryPagedPosts.ts` | カテゴリページド投稿取得 |
| `useLocale` | `src/i18n/provider.tsx` | 現在のロケール取得 |
| `useSayoConsent` | `src/components/features/sayo/useSayoConsent/` | サヨの利用規約に同意済みか（localStorage）と、同意の保存 |
| `useDevChoice` | `src/hooks/useDevChoice.ts` | 開発者ツールの「選択肢から1つ選ぶ設定」の読み書き。本番では常に既定値 |
| `useSayoClient` | `src/components/features/sayo/useSayoClient/` | `SayoProvider` に渡す `SayoClient` を選ぶ（本番＝本番のクライアント／開発＝開発者ツールの設定）。同じディレクトリの `resolveSayoFlags` は、開発者ツールのシナリオを表示・停止に反映する。`SayoDevelopmentProvider` で使う |

---

## 6. 型定義（`src/types/`）

| ファイル | 主要型 |
|---------|-------|
| `post.ts` | `Post`, `PostTaxonomy`, `FilterPost`, `PostContentData` |
| `wordpress.ts` | WordPress REST API・ACF フィールド型 |
| `franchise.ts` | `Franchise` 関連型 |
| `search.ts` | `SearchResult`, `SearchDimension` |
| `sayo.ts` | `SayoSummary`, `SayoArticle`, `SayoSession`, `SayoClient`, `SayoConversationTurn` など（サヨUI） |
| `devtools.ts` | `DevToolsPanelDef`（開発者ツールのパネル） |
| `css.d.ts` | CSS Module 型定義 |

---

## 7. i18n

### 構成（`src/i18n/`）

| ファイル | 役割 |
|---------|------|
| `provider.tsx` | `I18nProvider` + `useLocale()` hook |
| `t.ts` | `t(messages, path[], locale)` 翻訳関数。missing 時に `console.warn` |
| `topPageMessages.ts` | トップページ翻訳メッセージ |
| `searchPageMessages.ts` | 検索ページ翻訳メッセージ |
| `vodPageMessages.ts` | VOD ページ翻訳メッセージ |
| `vodReleasePageMessages.ts` | VOD配信情報ページ翻訳メッセージ |
| `theaterReleasePageMessages.ts` | 劇場公開情報ページ翻訳メッセージ |
| `nowShowingPageMessages.ts` | 劇場公開中の作品一覧ページ翻訳メッセージ |
| `seasonalReviewPageMessages.ts` | 季節まとめページ翻訳メッセージ（パンくず） |

### 対応言語

| コード | 言語 | 判定方法 |
|--------|------|---------|
| `ja` | 日本語 | ACF `lang` フィールド |
| `en` | 英語 | ACF `lang` フィールド |

### ルール（フェーズ 1）

- i18n はコンポーネント内に閉じる
- メッセージはコンポーネント配下の `i18n.ts` に定義する
- キーは UI 構造ベースで命名する（例: `cta.watch`）

---

## 8. スタイリング・デザイントークン

### 技術スタック

| 対象 | 技術 |
|------|------|
| pages / ui-parts / ui-layout / templates | Tailwind CSS v4 |
| features / ui-section / ui-home | SCSS（コンポーネントスコープ） |

### デザイントークン（`src/styles/tokens/`・`globals.css`）

- **カラー**: CSS 変数 `--color-*`（HEX 定義）
- **フォント**: CSS 変数 `--font-*`、`--font-size-*`
- **ブレークポイント**: `@theme` で一元管理（Tailwind プレフィックス `sm:` / `md:` / `lg:` で参照）
- **スペーシング**: Tailwind spacing tokens のみ（`0/1/2/3/4/5/6/8/10/12`）

### ブレークポイント生成

`scripts/generate-breakpoints.mjs` で `src/styles/generated/` に自動生成（生成物は `.gitignore` 対象。`predev` / `prebuild` / `prestorybook` で作成）。

### 詳細 SSG のビルドスクリプト

- `scripts/build-ssg.mjs` — `npm run build` の実体。`WP_SSG_BUILD=1` を Next ビルド子プロセスだけに設定し、終了後に生成数を集計する
- `scripts/report-detail-ssg.mjs` — `prerender-manifest.json` から詳細ページの種別×言語の生成数を `.next/ssg-detail-report.json` に出力。詳細ルートが ISR のまま・fallback が blocking でない場合はビルドを失敗させる
- `scripts/generate-genres.mjs` — `src/data/genres.json`（`.gitignore` 対象）を生成。`--required` かつ `WP_BUILD_TOKEN` 設定時は取得失敗でビルドを中止

---

## 9. Storybook

### 概要

| 項目 | 内容 |
|------|------|
| ストーリー総数 | 82 個 |
| バージョン | Storybook 10 |
| ビルダー | Vite（`@storybook/react-vite`） |
| テスト | `@storybook/addon-vitest`（ブラウザテスト） |

### モック（`.storybook/mocks/`）

| ファイル | 内容 |
|---------|------|
| `nextImage.tsx` | `next/image` モック |
| `nextLink.tsx` | `next/link` モック |
| `nextRouter.tsx` | `next/router` モック |

### Storybook 専用コンポーネント

| コンポーネント | パス | 説明 |
|--------------|------|------|
| `ProjectOverview` | `components/storybook/ProjectOverview` | プロジェクト概要ドキュメント |
| `DesignRules` | `components/storybook/DesignRules` | デザインルール可視化 |
| `Typography` | `components/typography/Typography` | タイポグラフィ・カラートークン展示 |

### locale 切り替え

Storybook toolbar（globe アイコン）で `ja` / `en` のリアルタイム切り替えが可能。

---

## 関連ドキュメント

| ドキュメント | 場所 | 内容 |
|------------|------|------|
| アーキテクチャ設計書 | `docs/features/ARCHITECTURE.md` | フレームワーク選定・技術スタック・WordPress 統合 |
| コンポーネント設計 | `.claude/rules/src/components.md` | レイヤー定義・index.ts ルール |
| スタイリング | `.claude/rules/styling.md` | Tailwind / SCSS 使い分け |
| libs 仕様 | `.claude/rules/src/libs.md` | ライブラリ関数仕様 |
| i18n 実装 | `.claude/rules/src/components/i18n-implementation.md` | i18n 設計・フェーズ構成 |
| Entity 実装仕様 | `docs/ENTITY_IMPLEMENTATION_SPEC.md` | Entity 設計 |
| TOP ショート動画紹介 | `docs/features/home_shorts_intro_video.md` | ACF `short_movie.youtube` の抽出・モーダル再生仕様 |
| TOP 劇場公開・VOD配信ハイライト | `docs/features/home_release_highlight.md` | 週次まとめ記事の本文からの作品リスト抽出・リンク解決仕様 |
| サヨ（AI映画店主）UI | `docs/develop/sayo_chat_spec.md` | 案Gの実装仕様（CSR・WordPressの表示／停止フラグ・コンポーネント配置）。開発中 |
| サヨ（AI映画店主）UI Todo | `docs/develop/sayo_chat_todo.md` | 案GのTodo（G1〜G10）と未決事項 |
| 開発者ツール（ローカル確認用 Box） | `docs/develop/dev_tools_box.md` | UI確認（mock）／API疎通確認の切り替え、サヨのUI確認シナリオ、パネルの足し方（ABテスト等）、未決事項 |
