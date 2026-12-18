---
paths:
  - src/pages/**
---

# src/pages/

Pages Routerを使う。App Routerには移さない。ページごとのレンダリング方式は、ルートの `AGENTS.md`「レンダリング方式」にある。

## 書き方

- スタイルはTailwindだけで書く（SCSS・インラインスタイルは使わない）。`className` の結合には `clsx` を使う。
- コンポーネントはそのままimportして並べ、ページ側ではTailwindで配置だけを決める。
- データは `src/libs/api/wordpress` の関数で取得する。リクエストには、クライアントが `_embed` と `acf_format=standard` を自動で付ける。

## URLと言語

- 言語は `useRouter().locale`（`ja` | `en`）で取る。正規URLは `/ja/...` / `/en/...` で、接頭辞が無いURLは `src/middleware.ts` が `/ja/...` へ転送する。
- URLは `src/libs/route.ts` のヘルパーで組み立て、パスを直書きしない。過去に `/posts/{slug}` の直書きが原因で、全記事が404になった。

## 一覧のページ送り

ページ送りは `?p=N` で表し、`/p/N` を使わない。両方が200を返すとSearch Consoleで別ページとして扱われ、重複コンテンツになる。実際に genre / tag で起きた。

| 項目 | 決まり |
|---|---|
| 1ページ目 | パラメータを付けない（`/ja/genre/drama`） |
| 2ページ目以降 | `?p=N`（`/ja/genre/drama?p=2`） |
| canonical | 自己参照（`?p=2` のページは `?p=2` を指す） |
| 旧 `/p/N` 形式 | 301で `?p=N` に寄せる |
| sitemap | 1ページ目だけを載せる |

- 一覧はSSGで、`getStaticProps` からクエリを読めない。そのため `src/middleware.ts` が `?p=N`（N≧2）を、URLはそのままで内部の `/p/N` ルートへrewriteする。
- i18nが有効だと、`/ja/genre/foo` でも middleware に渡る `pathname` が `/genre/foo` になることがある。接頭辞のある形と無い形の両方を受け、`nextUrl.locale` で補う。これを怠るとrewriteが効かず、常に1ページ目が表示される。
- `movie` / `anime` / `drama` / `vod` は、先に `?page=N`（`/page/N` へrewrite）で実装されている。新しい一覧は `?p=N` にそろえる。

## sitemap

新しいURLのルート（taxonomy・タグ・CPTなど）を追加したら、同じコミットで `src/pages/server-sitemap.xml.tsx` にも追加する。載せ忘れると検索エンジンに見つけてもらえないため。

| 追加したURL | sitemapへの載せ方 |
|---|---|
| 記事種別（movie / anime / drama などのCPT・カテゴリ） | `mapWPPostToPost` の `slug`（ロケール込みのフルパス）と、`getPostTypeArchivePath` の一覧ページ |
| taxonomyのアーカイブ（genre / tag / franchise など） | タームを全件取るAPI（`getGenres` / `getTags` / `getAllFranchiseSlugs` など）× `getTaxonomyUrl` |
| エンティティのページ（person / actor / company など） | 全件を取るAPI × `getEntityUrl` |
| VODのアーカイブ | `VOD_ARCHIVE_PATH_SLUGS` × `getVodArchivePath` |
| 固定ページ | `staticPaths` に追加する |

- ja / en の両方のURLを載せる。ただし記事詳細は、ACF `lang` に合う言語のURLを1本だけ載せる。
- タームを全件取るAPIが無ければ、先に `src/libs/api/wordpress/endpoints` に追加する（company で未対応だった前例がある）。
- 確認：`curl http://localhost:3000/server-sitemap.xml` で、新しいURLが含まれ、XMLとして正しいことを確かめる。
