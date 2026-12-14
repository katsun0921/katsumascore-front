# OpenNext Pages Router カスタム 404 問題

## ステータス

- 調査日: 2026-09-10
- 状態: 未解決
- 対象: Next.js 16.3.4 / `@opennextjs/cloudflare` 1.20.6
- 追跡先: [opennextjs-cloudflare PR #1346](https://github.com/opennextjs/opennextjs-cloudflare/pull/1346)

上流 PR が未マージのため、現時点ではプロジェクト固有の Worker ラッパーを追加せず、公式修正のリリースを待つ。

## 症状

Pages Router の動的ルートで `getStaticProps` または `getServerSideProps` が `{ notFound: true }` を返すと、HTTP ステータスは 404 になる一方、`pages/404.tsx` が描画されない。レスポンス本文は `This page could not be found` のみになる。

| 確認 URL | HTTP ステータス | 結果 |
| --- | ---: | --- |
| `/ja/vod/amazon-prime-video-jp?tag=sharks` | 404 | `This page could not be found` のみ |
| `/ja/vod/<存在しないslug>` | 404 | `This page could not be found` のみ |
| `/ja/404` | 404 | `pages/404.tsx` のカスタム HTML を表示 |
| `/ja/vod/prime-video?tag=sharks` | 200 | 正常な VOD 詳細ページを表示 |

期待する結果は、存在しない動的ルートでも HTTP 404 を維持し、`pages/404.tsx` のカスタム HTML を返すことである。

## 原因

Next.js 16.3 系の Pages Router では、ルートが `notFound` を返した場合に `routerServerContext.render404` を使ってカスタム 404 を描画する。このコールバックが登録されていない場合、Next.js のルートハンドラーは `This page could not be found` を直接返す。

OpenNext は Next.js のリクエストハンドラーを直接呼び出しているが、初回リクエストの前に `render404` が登録されていない。上流 PR #1346 は、この初期化処理を追加して Pages Router の `notFound` 結果でもカスタム 404 を描画する修正である。

## Incremental Cache との関係

`open-next.config.ts` の `staticAssetsIncrementalCache` は、ビルド時に事前生成された HTML と ISR キャッシュを実行時に読み出すための設定である。これを設定することで `dummy` キャッシュによる毎回の再生成は解消できるが、今回のカスタム 404 描画問題は解消しない。

両者は同じ OpenNext 実行環境で発生しているが、原因と修正箇所は別である。

## バージョンを戻す場合の注意

`@opennextjs/cloudflare` だけを 1.20.2 に戻しても、Next.js 16.3.0 との組み合わせでは同じ現象を確認している。バージョンを戻す場合は、Next.js と OpenNext を互換性のある組み合わせで固定し、動的ルートの 404 を含む統合確認を行う必要がある。

公式修正がリリースされるまでは依存関係の変更を行わず、PR #1346 のマージとリリースを確認してから更新する。

## 修正版への更新後に確認すること

- 存在しない VOD slug が HTTP 404 を返す
- `getStaticProps` / `getServerSideProps` の `notFound` で `pages/404.tsx` が描画される
- レスポンスの `content-type` が `text/html` になる
- 存在しない通常パスでもカスタム 404 が描画される
- `/ja/404` の直接表示が引き続き正常に動作する
- 存在する VOD 詳細ページが HTTP 200 で表示される
- ISR ページで `x-nextjs-cache` が継続的に `MISS` にならず、キャッシュが利用される

## 参考資料

- [OpenNext PR #1346: Pages Router の `notFound` でカスタム 404 を描画する修正](https://github.com/opennextjs/opennextjs-cloudflare/pull/1346)
- [Next.js: Custom Error](https://nextjs.org/docs/pages/building-your-application/routing/custom-error)

## 2026-10-22 詳細SSGと一覧ISRの併用

- ローカルの `open-next.config.ts` は `defineCloudflareConfig()` のみ、incremental cache 未設定だった。依存ライブラリの static-assets 実装は読み取り専用で `set/delete` に対応せず、一覧ISRと未生成パスのblocking生成を永続化できない。
- 対応：公式の `r2IncrementalCache` + `doQueue`、`NEXT_INC_CACHE_R2_BUCKET`、`NEXT_CACHE_DO_QUEUE`、`WORKER_SELF_REFERENCE` を設定する。R2はページキャッシュ専用で、画像URL/保存先は変更しない。
- `wrangler deploy` 直接実行を `opennextjs-cloudflare deploy` に変更する。同コマンドはデプロイ前に生成済みキャッシュをR2へ投入する（ローカル依存の `dist/cli/commands/deploy.js` で確認）。previewもOpenNext経由でキャッシュを投入する。
- デプロイ前の準備：R2バケット `katsumascore-incremental-cache` を作成し、デプロイトークンにR2書き込み権限を与える。DOはWrangler migration v1で作成する。WAFの秘密ヘッダー除外とActions Secret `WP_BUILD_TOKEN` も必要。これらの本番操作は今回未実施。
- 参照：[OpenNext公式キャッシュ構成](https://opennext.js.org/cloudflare/caching)。タグベースの再検証は今回追加しない。既存 `/api/revalidate` の動作は本番相当環境で別途確認が必要。
- 検証結果は本節へ追記する。R2/DO未作成・WAF未設定状態では本番デプロイを実行しない。

### 2026-10-23 ローカル検証結果

実WPのNextビルドは615秒で成功、詳細3,347件はすべてrevalidateなし・blocking。production `next start` 上で未生成モック記事を初回200/MISS、2回目200/HIT、生成時JST日付保持、不存在404として確認した。一覧/TOPのISR秒数も維持されている。これはNodeサーバーでの検証であり、Cloudflare R2/DOによる永続化・キュー再生成・本番CPU制限を確認したものではない。Cloudflareバンドルの実ビルド、WAF/Secrets/R2準備後のActions実行と本番ISR検証は未実施。


### 2026-10-23 WAF移行前の互換動作を維持

確定方針に従い、WP取得失敗でビルドを中断する条件を「WP_BUILD_TOKEN登録済みのビルド」に限定した。未設定のActionsも実行可能とし、403時は既存のnull/空データへの復旧と空パス+blockingを使う。ジャンル事前取得と生成数レポートも同じ条件にそろえた。トークンはWAFの秘密ヘッダー除外設定後に登録し、その時点から403を含む取得失敗を致命的に扱う。`BUILD_WP_UNREACHABLE.md` に残る過去の403によるデプロイ停止を、無条件throwで再発させないための変更である。条件切替のモック検証は完了したが、WAF/Secrets変更やCloudflare本番デプロイは実施していない。


## 2026-10-23 PR #259の緊急SSG実装を恒久構成へ取り込む

参照PR：[緊急対応のSSG切り替え #259](https://github.com/katsun0921/katsumascore-front/pull/259)。調査時のheadは `12158d79c520d31af16bc99e345fe5c383ddc013`。PR全体の差分と、以下の実装を比較した。PR自体のマージや緊急ブランチの変更は行っていない。

| 参照実装 | 判断と今回の適用 |
|---|---|
| [`open-next.freeze-cache.ts`](https://github.com/katsun0921/katsumascore-front/blob/12158d79c520d31af16bc99e345fe5c383ddc013/open-next.freeze-cache.ts) | **キー互換の考え方を採用**。読み取り専用static-assets実装は採らず、R2の実行時値を優先して、未保存のPagesだけ事前生成のパスキーへフォールバックする。 |
| [`src/libs/freeze/wpFetchGuard.ts`](https://github.com/katsun0921/katsumascore-front/blob/12158d79c520d31af16bc99e345fe5c383ddc013/src/libs/freeze/wpFetchGuard.ts) | **256MiBの保持上限、本文を保持してResponseを毎回再構築する方式を採用**。ArrayBufferのbyteLengthで計算し、未消費のResponse.cloneストリームを保持しない。204/205の本文はnullとする。 |
| [`scripts/summarize-freeze-build.mjs`](https://github.com/katsun0921/katsumascore-front/blob/12158d79c520d31af16bc99e345fe5c383ddc013/scripts/summarize-freeze-build.mjs) | **種別×言語の実数集計を採用**。既存のNext生成マニフェスト集計へ `countsByLocale` を追加した。OpenNextキャッシュファイルの件数を検証したという意味ではない。 |
| [`src/libs/freeze/enumeratePaths.ts`](https://github.com/katsun0921/katsumascore-front/blob/12158d79c520d31af16bc99e345fe5c383ddc013/src/libs/freeze/enumeratePaths.ts) | 全ページ取得・ja/en列挙・記事のカテゴリ/ACF言語による絞り込みは恒久実装で対応済み。今回は既存の無制限ページネーションと正規URL判定を維持する。 |

### R2でも発生する事前生成キャッシュのキー不一致

PRの実機記録を受け、ローカル依存の実装を確認した。

- NextのPages実行時キーは `/route-cache/PAGES/<source hash>/$/ja/movie/example`。
- OpenNextのキャッシュ投入処理 `getCacheAssets` は、配置パスから `/ja/movie/example` をキーにする。
- R2の `computeCacheKey` は渡されたキー全体のSHA-256を使うため、2つのキーは別のR2オブジェクトになる。
- 旧ローカル依存のOpenNext 1.20.7で発見した後、`npm ci` でlockfileどおりの **OpenNext 1.20.12 / Next 16.4.2** に揃えた。同じR2実装に対するテストでも、パスキーで投入したページを実行時キーから直接読めないことを再現した。package.json/package-lock.jsonのバージョン指定は変更していない。

対応は `src/libs/cache/prerenderedPagesCache.ts`。`get` は元のキーを優先し、missしたPagesキャッシュだけパスキーを参照する。App Router・fetch・composableキーには変換を適用しない。事前生成データのlastModifiedも変更しない。`set` は元のキーへ書き込み、ISRとblocking生成の保存・キーの区別を維持する。`delete` は元のキーと対応する事前生成キーの両方を削除し、削除後に古いseedへ戻ることを防ぐ。`name` は `cf-r2-incremental-cache` のままとし、OpenNextのR2投入処理を有効に保つ。

### 採用しなかった緊急対応

- static-assetsの読み取り専用キャッシュ・`set/delete` のno-op：一覧ISRとblocking生成の保存が必要なため。
- `fallback: false`・全ページSSG化：一覧ISRに新記事のリンクが現れる現在の要件と合わないため。
- 画像のダミー差し替え、検索/APIの503化、関連記事等の停止、サイトマップの全面静的化：WP停止時専用の変更で、今回の範囲外。
- 30分TTLのビルドをまたぐディスクキャッシュ：日次ビルドでは新しいデータを取り、前回の取得値を持ち越さないため。プロセス内の共有だけを維持し、新しい生成ディレクトリは追加しない。
- globalThis.fetchの置換・process.exitによる無条件終了・再試行5回：現在の共通通信入口、同時4件、最大3回再試行、トークン登録済みビルドだけ中断する方針を維持するため。
- 全コレクションへの一律0件禁止：正常な空コレクションと取得失敗を区別し、未設定時の互換動作を保つため。

### 検証と範囲

- 実際のOpenNext R2実装を、メモリ上のR2バインディング代替に接続して検証した。キー不一致の再現、seed読み出し、元の日時の維持、ISR更新値の優先、blocking生成値の保存、削除後にseedが復活しないこと、fetch/App Routerへの非適用を確認した。Cloudflareの実R2にアクセスしたテストではない。
- WPキャッシュは小さい上限値で超過応答の非保持・取得中の共有・失敗後の回復を確認。既存の通信制限・トークン条件・言語・生成日付・404復旧の検査も通過した。
- `npm run test:ssg` 13検査、`npm run test:wp-schema` 2検査、`npm run typecheck`、`npm run lint`、`git diff --check` が成功。OpenNext設定のR2名・get/set/delete・DOキューも読み込み確認した。
- 既存の3,347件の生成マニフェストから言語別集計を確認（ja 1,735 / en 1,612 / default 0）。これは既存ビルドの再集計で、今回の変更後・依存を揃えた後の全件再ビルドではない。
- Cloudflare向けの新規バンドル生成、R2/DOの実機検証、本番デプロイは未実施。WAF・Secrets・R2の準備後に、WPを読まなくても事前生成済みページを返せることと、一覧ISR・新規パス生成の両立を確認する。

## 2026-10-23 Node.js・Next.js・OpenNextのバージョン調査

今回は調査のみで、package.json・lockfile・Node実行環境の変更は行っていない。

| 項目 | 指定 | lockfile / 実インストール | 確認結果 |
|---|---|---|---|
| Node.js | enginesと.node-versionが25.8.1 | 実行環境25.8.1 | 指定と実体は一致。ただし25系列は2026-06-01でサポート終了 |
| npm | packageManager / enginesが11.11.0 | 実行環境11.11.0 | Node要件は `^20.17.0 || >=22.9.0`。Node 24.22.1でも条件を満たす |
| next | ^16.3.1 | 16.4.2 / 16.4.2 | npmのlatestも16.4.2。Next自体のNode要件は>=20.9.0 |
| eslint-config-next / @next/env / @next/eslint-plugin-next | configは16.4.2固定 | 全て16.4.2 | 現在のNextと一致 |
| @opennextjs/cloudflare | ^1.20.12 | 1.20.12 / 1.20.12 | peer Nextは `>=15.5.28 <16 || >=16.4.1`。現在の16.4.2は範囲内 |
| @opennextjs/aws | 間接依存 | 4.1.11 / 4.1.11 | 同じNext peer条件 |
| @types/node | ^26 | 26.6.5 | Node実行環境25とはメジャー不一致。24へ移行する場合は型も24系へ合わせる候補 |
| vitest | ^5.0.0 | 5.0.5 | Node要件 `^22.12.0 || ^24.0.0 || >=26.0.0` にNode25が含まれない |
| sharp | Nextの間接依存 | 0.35.5 | 2026-10-14のNextセキュリティ情報に記載された修正版の条件を満たす |

### 判断

- **優先はNodeを24.22.1 LTSへ揃えること**。公式スケジュールでは24は2026-10-20からMaintenance LTS、2028-04-30までサポート予定。26は調査日にはまだCurrentで、LTS開始予定は2026-10-28。
- lockfile内の依存のenginesをmacOS arm64とCIのLinux x64それぞれで照合した。Node25ではVitestが不適合、24.22.1ではルートのNode25固定指定を除いて対象プラットフォームの依存に不適合はなかった。これは宣言上の確認であり、Node24での実ビルド検証は未実施。
- 現在のNext16.4.2とOpenNext1.20.12はpeer条件上整合している。package.jsonのNext下限 `^16.3.1` はOpenNextの許容しない版も含むため、将来変更時には `^16.4.2` または16.4.2固定など、下限・固定方針を揃える候補とする。既存lockfileのnpm ciで16.3が選ばれるという意味ではない。
- OpenNext最新は1.20.13（2026-10-21公開）。Next15のサポート判定、Server Actionsのredirect host、Webpackの名前付きチャンクに対する修正。今回追加したPagesのキャッシュキー互換処理を不要にする修正という記載はない。更新は別途ビルド検証して判断する。
- Cloudflare本番はローカルNode25そのものではなく、Workersのnodejs_compat上で動く。Nodeの選択は開発/CIのビルド・テスト環境の問題として扱う。

参照：

- [Node公式リリーススケジュール](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json)
- [Node 24.22.1 LTS（2026-10-21セキュリティリリース）](https://nodejs.org/en/blog/release/v24.22.1)
- [npm公式レジストリのNext latest](https://registry.npmjs.org/next/latest)
- [Nextの2026-10-14セキュリティ情報](https://nextjs.org/blog/nextjs-security-update-october-14-2026)
- [Vitest 5.0.5のpackage.json](https://raw.githubusercontent.com/vitest-dev/vitest/v5.0.5/packages/vitest/package.json)
- [OpenNext 1.20.12](https://github.com/opennextjs/opennextjs-cloudflare/releases/tag/@opennextjs%2Fcloudflare@1.20.12)
- [OpenNext 1.20.13](https://github.com/opennextjs/opennextjs-cloudflare/releases/tag/@opennextjs%2Fcloudflare@1.20.13)

## 2026-10-23 Node.js 24 LTSへの移行

Node.js 25系列のEOLとVitest 5のNode要件を踏まえ、`.node-version` と `package.json` の `engines.node` を24.22.1へ変更した。Actionsは既存の `node-version-file: package.json` から同じバージョンを使用する。`@types/node` は24系へ揃え、lockfileでは24.19.2（依存するundici-typesは7.24.6）を固定した。npm 11.11.0、Next.js 16.4.2、OpenNext 1.20.12は維持した。

ローカルのHomebrew `node@24` は実体が25.8.1を指していたため、公式配布の24.22.1を `/tmp` に取得して検証した。システム全体のNodeのリンクは変更していない。ローカル開発でも24.22.1を有効にする必要がある。

Node 24.22.1 + npm 11.11.0で `npm run typecheck`、`npm run lint`、`npm run test:ssg`（64件）、`npm run test:wp-schema`（2件）が成功した。SSGテストのモックサーバーはサンドボックス内でlocalhost待受が拒否されたため、制限外で再実行して成功を確認した。今回のNode変更後の本番ビルド・Cloudflareデプロイは未実施。

### 2026-10-24 Node 24.22.1でのビルド検証

公式配布のNode 24.22.1（SHASUMS256で照合）+ npm 11.11.0で `npm ci --engine-strict` が成功し、エンジン不適合はなかった。続けて以下を確認した。

- `npm run test:ssg`（65件）、`npm run test:wp-schema`（2件）、`npm run typecheck`、`npm run lint`、`npm run lint:scss` が成功。
- `USE_WP_MOCK=true` で `npm run build`（`scripts/build-ssg.mjs`）が成功。詳細33件を生成し、生成数レポートの検査（revalidateなし・blocking）を通過。`/[slug]` はjaのみ事前生成（3件）。
- 同条件で `npx opennextjs-cloudflare build` が成功し、`.open-next/worker.js` を出力。警告は `compatibility_date: 2026-03-30` の更新推奨のみ。

モックデータでのビルドであり、実WPでのビルド、R2/DO/WAF/Secrets準備後のActions実行、Cloudflareへのデプロイは未実施。

## 2026-10-24 npm auditの脆弱性修正

`npm audit` で21件（low 2 / moderate 5 / high 14）を再現した。通常の `npm audit fix --ignore-scripts` で7件まで減少したが、OpenNextの間接依存に残るglobとundiciについては `--force` がOpenNext 1.20.9へのダウングレードを提案した。この提案は適用せず、依存先を限定したoverridesで修正版を指定した。

- `@node-minify/core` の固定依存glob 10.3.3を10.5.0へ変更。[GHSA-5j98-mcp5-4vw2](https://github.com/advisories/GHSA-5j98-mcp5-4vw2)の修正版で、同じ10系を維持する。OpenNext側の利用はglobSyncだが、CLIを含む脆弱な依存自体を置き換えた。10.5.0にもnpmの旧系列廃止警告は出るため、上流の依存更新後にoverrideの撤去を検討する。
- `miniflare` の固定依存undici 7.29.1を7.30.1へ変更。同じ7系の修正版に限定する。
- lockfile上のOpenNext Cloudflareは1.20.12から1.20.13、AWSは4.1.11から4.1.12、Wranglerは4.151.0から4.152.0、Miniflareは5.20261012.0-betaから5.20261019.2-betaへ更新。Next 16.4.2とReact 19.3.1は維持した。
- 通常の監査修正でViteが7.3.2から8.3.5へ更新された際、StorybookのCSS最小化で既存の `@media (min-width: var(--breakpoint-lg))` に対する `Invalid media query` が発生した。不要なメジャー更新を避け、devDependenciesにVite `^7.3.7` を明記して修正済み7系へ揃えた。

型チェックと初回のNextビルドは、古い `.next/dev/types/validator.ts` に残る削除済みAPI `src/pages/api/vod-related.js` への参照で失敗した。生成済みのdev用型ディレクトリを `/tmp` へ退避すると型チェックは成功した。ソースやtsconfigを変更する必要はなかった。

Node 24.22.1 / npm 11.11.0でSSGテスト65件、WPスキーマテスト2件、Lintが成功。`USE_WP_MOCK=true` でCloudflare向けビルドも成功し、詳細33件と `.open-next/worker.js` を生成した。監査は0件となった。実WPによる全件ビルド、Cloudflareへのデプロイ、実R2/DO上の検証は未実施。

最終lockfileで `npm ci --engine-strict` とVite 7.3.7によるStorybookビルドも成功し、クリーンインストール後の監査も0件だった。CloudflareビルドはViteの7系への固定前に実施した（ViteはStorybook用の開発依存）。

## 2026-10-24 PR #260マージ後のActions失敗

- PR #260はJST 19:03:12にmainへマージされた（`2a635b24bd10e1fc48b27ac5a103dade937373b6`）。自動起動した [Deploy Cloudflare Workers #202](https://github.com/katsun0921/katsumascore-front/actions/runs/40084378670) は失敗した。
- 依存インストールは成功。OpenNextから起動した `npm run build` のprebuildで、`generate-genres.mjs --required` が `generate-genres failed: HTTP 403` を返して停止した。Nextのページ生成・R2へのキャッシュ投入・Workerデプロイには到達していない。
- Actionsでは `WP_BUILD_TOKEN` が設定済みであり、ジャンル取得失敗を致命的に扱う条件が有効だった。コードは共通の `wpFetch` を経由してWP RESTへ `x-build-token` を付与する。403の発生源（Cloudflare WAF・オリジン側制限等）と具体的な遮断ルールはログだけでは確定していない。
- 次の確認：実行時刻（UTC 10:03:42前後）のWAFイベント、RESTのgenreパスに対する除外範囲、WAF側の照合値とActions Secretの一致、他の遮断ルールの適用を確認する。値そのものはコード・ログに記録しない。解消後にActionsを再実行し、実WPでの全件生成とR2/DO配信を検証する。設定変更・再実行は未実施。

### ConoHa設定の確認と応答診断の追加

- ユーザー確認では、ConoHaの海外アクセス制限はREST-APIがOFF、ダッシュボード/XML-RPC API/wlwmanifest.xmlがON、Abilities APIがOFF。ConoHa WAFログに該当記録はない。これだけでは遮断元を確定できず、既存記録の「ConoHa WAFが原因」という記述も推定として扱う。
- `generate-genres.mjs` の非2xx応答に診断ログを追加した。HTTPステータス、既知のServer/Content-Type分類、CF-Rayの有無、Cloudflare challengeヘッダー、本文のCloudflare/ConoHa/Forbidden Access/WordPress RESTエラー形式の有無を出力する。Cloudflareの痕跡があっても、経由しただけか遮断したのかは追加調査が必要。
- 本文は最大16KiBまで読み、URL・Cookie・任意のヘッダー値・本文の生値は出さない。秘密値が応答に反射されてもログへ出さず、固定の分類値と真偽値だけを記録する。厳格モードによるビルド停止は維持する。
- 次回、修正を含むActions実行の `[generate-genres] WP response diagnostics:` を確認する。従来の失敗ジョブを再実行するだけでは古いコミットを使うため、この診断は追加されない。今回の変更は診断追加であり、403解消や本番反映を確認したものではない。
- ローカル検証：`npm run test:ssg` は68件成功（localhost待受制限のためサンドボックス外で実行）、`npm run typecheck` 成功。反射された秘密値の非出力、本文読み取り上限、子プロセスの実ログと403時の異常終了維持を確認した。

### CloudflareのAzure ASN遮断ルールを確認

- ユーザー提供のCloudflareイベント（JST 19:27:40）に、`cms.katsumascore.blog` の `GET /wp-json/wp/v2/genre?per_page=100&acf_format=standard` がCustom rulesでBlockされた記録がある。User-Agentはnode、ASNはAS8075 Microsoft Corporation。該当ルール名は `Block Azure ASN to cms`、条件は `(http.host eq "cms.katsumascore.blog" and ip.src.asnum eq 8075)`。
- このイベントの遮断元はCloudflareのカスタムルールと確認できた。最初の失敗時刻19:03とは異なるイベントだが、ジャンルAPIの同じリクエスト条件を遮断するルールが判明した。ConoHa WAF原因説はこの記録に基づいて見直す。
- 対応案：既存Block条件へ、GET・`/wp-json/`配下・`x-build-token`の値一致をすべて満たす場合だけ除外する条件を追加する。照合値はActions Secret `WP_BUILD_TOKEN` と同じ値をCloudflare側で設定し、リポジトリやチャットへ記載しない。ルール全体の無効化や全WAFのSkipは行わず、このBlockルールの適用範囲だけを調整する。設定変更・再実行・403解消確認は未実施。

### トークン更新後の5回目：WP取得成功、R2有効化で停止

- ユーザーがトークンを更新して実行した [5回目のdeployジョブ](https://github.com/katsun0921/katsumascore-front/actions/runs/40084378670/job/120852476049) を確認。WP取得を通過し、Nextの3,566ページ生成とOpenNextのWorkerバンドル生成が成功した。詳細SSGレポートは3,337件、Nextビルド所要時間808秒。固定ページはjaのみ15件で、過去の両言語生成時の件数と単純比較しない。
- 停止箇所は `Populating remote R2 incremental cache...`。バケット `katsumascore-incremental-cache` の存在確認がCloudflare APIの403、code 10042、`Please enable R2 through the Cloudflare Dashboard.` で失敗した。今回の403はWP取得とは別で、デプロイ先アカウントのR2有効化を確認する必要がある。R2キャッシュ投入とWorker更新の完了は確認できていない。
- 次の対応：Workerと同じCloudflareアカウントのR2を有効化し、設定名のバケット作成・デプロイトークンのR2権限を確認して再実行する。既に別アカウントでR2を使用している場合は、デプロイ先アカウントの相違も確認する。アカウントIDはActionsログでは未設定だった。
- 別途 `DOQueueHandler` がWorkerからexportされていないというローカルworkerdの警告も出た。今回の致命的エラーはR2有効化だが、この警告は実際のバンドルexportと本番DO動作で継続確認する。R2未確認のままDOも正常と判断しない。

### 6回目の実行：R2投入とWorkerデプロイ成功

- [6回目のdeployジョブ](https://github.com/katsun0921/katsumascore-front/actions/runs/40084378670/job/120856410831) は成功した。JST 20:20:25に `Successfully populated cache with 3550 entries`、20:20:37に `Deployed katsumascore triggers` を確認。ビルド・デプロイ合計802秒（13分22秒）。
- Worker `katsumascore` のVersion IDは `7167afdd-e5ed-4dba-a447-5ac01e904052`。R2バケット `katsumascore-incremental-cache`、Durable Object `DOQueueHandler`、自己参照Workerのバインディングがデプロイ結果へ表示された。生成数レポートのartifact保存も成功した。
- これはWP取得・実ビルド・実R2へのキャッシュ投入・Worker更新までの成功確認。カスタムドメインでの実表示、R2キャッシュ読み出し、一覧ISR・DO再生成キュー、未生成パスのblocking生成の本番動作は、このActions成功だけでは検証済みとしない。

### デプロイ後の表示確認：Xタイムラインと映画2ページ目

- `/ja/movie/biohazard-2026` の公式SNSでXタイムラインの表示失敗をChromeで再現した。`widgets.js` は読み込まれ、プロフィール `biomovieJP` のタイムラインiframeが生成されたが、表示完了せず「公式 X を開く」へフォールバックした。公開タイムライン配信URLへの別途HTTP確認でも429 `Rate limit exceeded` が返った。記事データに単体投稿embedはなく、プロフィールタイムラインを使う状態。SSGキャッシュ欠落とは区別する。
- `/ja/movie?page=2` と内部ルート `/ja/movie/page/2` の双方が404、応答はプレーンテキスト `This page could not be found`、`x-nextjs-cache: MISS`。rewriteだけの不具合ではない。
- 実Workerの `wrangler tail` を読み、同内部ルートへのアクセスで `[loadCategoryListPage] カテゴリ一覧を取得できなかった（slug=movie）` を確認した。実行結果はexceptionなし・HTTP404。`getStaticPaths`が空の一覧ページは実行時にWPカテゴリを取得し、取得失敗を `notFound: true` として返すため404になる。ビルド時取得成功だけでは、実行時のWP疎通を保証しない。
- ローカル回線から同じ `/wp-json/wp/v2/categories?per_page=100&_embed=1&acf_format=standard` は200。実Workerでの失敗ステータス/例外種別は既存endpointのcatchで記録されず、遮断元は未確定。Cloudflareの同時刻イベントと、必要なら実行時通信の安全な診断ログで追加調査する。WAF変更・Worker Secret変更・製品コードの修正はこの確認では実施していない。

### 実行時WP取得失敗の原因：Workersが `redirect: 'error'` を拒否

- 原因はWAFではなく、実行時transport（`src/libs/api/wordpress/transport.ts`）の `fetch(..., { redirect: 'error' })`。workerdは `Invalid redirect value, must be one of "follow" or "manual" ("error" won't be implemented since it does not make sense at the edge ...)` で例外を投げる。ローカルの `wrangler dev`（compatibility_date 2026-03-30・nodejs_compat）で再現し、`manual` と `follow` は200を返した。
- Nodeで動くビルド時は `error` が有効なため、ビルドとActionsは成功し、未生成パスのblocking生成・一覧ページ・ISR再生成など実行時のWP取得だけがすべて失敗していた。各endpointのcatchが例外を握り、`notFound` として404になる。`/ja/person?page=2` などビルド済みキャッシュから返るページは影響を受けない。
- 修正：実行時のみ `redirect: 'manual'` に変更した。3xxは非2xx応答として呼び出し元へ返り、`x-build-token` はリダイレクト先へ送られない。ビルド時（Node）は `error` のまま。単体テストで実行時の指定が `manual` であることを固定した。
- XタイムラインはX側の429が原因で、この修正とは無関係。ウィジェット枠の `min-height` により `offsetHeight === 0` の失敗判定が働かず、空白のまま公式リンクだけが出る。

### 20:31:27の遮断イベントはURL Leak Checkのビルドと一致

- ユーザー提供イベントはJST 20:31:27、AS8075/Nodeから `/wp-json/wp/v2/genre` へのGETが `Block Azure ASN to cms` により遮断されたもの。直前の映画一覧404の対象 `/categories` とは異なる。
- [URL Leak Checkのジョブ](https://github.com/katsun0921/katsumascore-front/actions/runs/40090191572/job/120861111613) の同時刻20:31:27.337に、ジャンル取得の診断がHTTP403・CloudflareのHTML応答を記録した。`.github/workflows/url-leak-check.yml` のBuildは `WP_API_URL` を渡すが `WP_BUILD_TOKEN` を渡していない。Secretの登録だけではこのジョブの環境変数にはならず、トークン例外に一致しない。
- 同ジョブは未設定時の互換処理で続行して成功したが、ジャンル空配列・詳細パス列挙スキップの警告がある。この成功は実WPデータを使った検証成功と同義ではない。今回のイベントはPR検査側の取得失敗を説明するが、本番Workerでのカテゴリ取得失敗の遮断証拠とはしない。ワークフロー修正は未実施。

### PR #267マージ後のデプロイ結果

- [Deploy Cloudflare Workers](https://github.com/katsun0921/katsumascore-front/actions/runs/40090465266) はコミット `3cf77cc28eee670f2e3b287d02179a916cd950ea` で成功し、Build and deployおよびレポート保存が完了した。
- 完了後に公開URL `/ja/movie?page=2` をHTTPで再確認したが404が継続した。今回の変更はビルド前のジャンル取得の診断追加であり、実行時カテゴリ取得失敗を解消する変更は含まれていない。

### PR #268反映後：TOPと映画2ページ目の応答を確認

- [デプロイ実行](https://github.com/katsun0921/katsumascore-front/actions/runs/40092688703) は成功。JST 21:26:55にWorker Version `f846ef6b-589f-453f-90ea-39fef27e65ac` を反映した。Nextビルドは詳細3,337件・934秒、ビルドとデプロイ全体は1,091秒。
- 反映後の公開HTTP確認では `/ja` は200（HIT）で、ページデータにランキング10件・最新レビュー8件・アニメ8件・高評価8件・劇場公開中5件が含まれる。ChromeでもTOPのヒーロー画像・ランキング・最新レビューの実表示を確認した。`/` から `/ja` への遷移も200。
- `/ja/movie?page=2` は200になり、`/movie/page/[page]` のページデータに記事13件が含まれる。前回確認時の404から改善した。
- `wrangler tail` で新Versionの配信を確認した。画像リクエストには `env.IMAGES binding is not defined` の警告が出るが、画像表示自体はChromeで確認できた。画像最適化bindingの警告と、TOPの投稿データ取得を混同しない。
- ユーザーがプライベートウィンドウでTOP表示を確認した。通常ウィンドウ側のキャッシュが影響した可能性はあるが、原因を確定したものではない。全地域・全端末やISR再生成の継続動作まで正常と断定するものではない。

### 調査用の応答診断コードを撤去

- 原因調査に使用した `scripts/wp-response-diagnostics.mjs` と、`generate-genres.mjs` の応答分類ログを削除した。診断専用の3テストと、そのログを捕捉する補助処理も削除した。
- 通常のHTTPステータス付きエラー、トークン設定時のビルド停止、未設定時の復旧処理は維持する。PR #268の実行時 `redirect: 'manual'` と、その回帰テストは維持する。上記の診断追加に関する記録は調査履歴として残す。
- X非表示についてはユーザーが単体投稿の埋め込みコード未設定を確認した。未設定時にプロフィールタイムラインへ切り替わり、その配信先の429も観測された。今回の撤去でSNS設定や描画コードは変更しない。
- 撤去後の検証：`npm run test:ssg` は65件成功、`npm run typecheck`、変更したスクリプトとテストのESLint、`git diff --check` は成功。SSG検査はlocalhost待受を使うためサンドボックス外で実行した。

### 2026-11-01 画像が403になる障害と、`/media/` 経由への変更

- 現象：TOPのサムネイルで `/_next/image` が403（本文 `"url" parameter is valid but upstream response is invalid`）。Xserverのアクセスログでは、UAが `-` のWorker由来の `/wp-content/uploads/` と `/wp-json/` が、2026-10-31 20:27 JST以降に403（1,354バイト）になっていた。20:27は `.htaccess` の `X-Origin-Secret` 確認を有効にした時刻。
- 原因：Cloudflare経由のcurlやブラウザにはTransform Ruleで秘密ヘッダーが付く。一方、Workerから同一ゾーンの `cms` を取る通信にはTransform Ruleが効かず、キャッシュに無い応答だけが `.htaccess` の確認で403になった（直接GETで温めると次のWorker取得はキャッシュで成功する）。
- 暫定対応：`.htaccess` から `RewriteRule ^ - [F,L]` を一時的に外して復旧した。
- 恒久対応：`wpFetch` と `/media/*` で `X-Origin-Secret`（`WP_ORIGIN_SECRET`）を付ける。WP応答の画像URLは `/media/` へ書き換える。
- OpenNext（`@opennextjs/cloudflare` 1.20.13）の `images.js` は、`/` で始まるURLを `env.ASSETS`（静的アセット）からしか取らない。このため `/media/` をWorkerのルートとして `/_next/image` に渡す方式は使えない。`env.IMAGES` も未設定で最適化は行われていない（原画像を返すだけ）ため、`images.unoptimized: true` とし、`/media/` を直接配信する。
- PR #286のレビューで、画像本文の取得中に切断すると、502応答に成功用の `max-age=3600, s-maxage=86400` が残ることをモックで再現した。画像APIは初期値を `Cache-Control: no-store` とし、GETの本文取得完了後にだけ成功用のヘッダーへ切り替える。HEADの成功時は従来のキャッシュ設定を維持する。本文取得失敗・取得開始時の例外・403・非画像・404と、GET/HEAD成功時を回帰テストで確認する。


### 2026-11-01 デプロイ時のGitHub Actions Node.js 20非推奨警告

- Workersデプロイで `actions/setup-node@v4` と `actions/upload-artifact@v4` のNode.js 20非推奨・Node.js 24強制実行の警告が出た。対象はAction自身の実行ランタイムで、`package.json` のビルド用Node.jsは既に24系だった。
- 全ワークフローの該当Actionをそれぞれ `actions/setup-node@v6` と `actions/upload-artifact@v6` へ更新した。`node-version-file: package.json`、npmキャッシュ指定、artifactの保存条件・パスは維持する。
- 公式のAction定義で両方の `runs.using: node24` を確認した（[setup-node v6](https://github.com/actions/setup-node/blob/v6/action.yml)、[upload-artifact v6](https://github.com/actions/upload-artifact/blob/v6/action.yml)）。[GitHubの移行案内](https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/)に沿った対応。
- ローカルでは全7ワークフローのYAML解析、変更した5ワークフローが対象Actionのバージョン変更のみであること、`git diff --check` の成功を確認した。実際のActions実行・警告解消は次回実行時に確認する。

## 2026-11-07 npm auditのmoderate 17件を解消

- `npm audit --json` でmoderate 17件（high / criticalは0件）を確認。主な起点はglobとminimatchの2つのアドバイザリで、OpenNext・Storybook・ESLintなど依存元も影響対象として数えられていた。
- [globのAbortSignal問題（GHSA-3g3m-2fjr-6pw4）](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)は14.0.2で修正。[minimatchのパターン増幅問題（GHSA-g3hv-75wg-m249）](https://github.com/advisories/GHSA-g3hv-75wg-m249)は11.0.1で修正。どちらもNode.js 24.22.1で利用可能。
- `npm audit fix --force` はOpenNext Cloudflare 0.3.0、Storybook 8.5.3、ESLint 9.39.5などへの変更を提案したため適用しなかった。
- `overrides.glob` を14.0.2にし、従来の `@node-minify/core` 限定の10.5.0指定を置き換えた。OpenNextとStorybookが使用するglobも修正対象に含める。
- `overrides["minimatch@>=7 <11.0.1"]` を11.0.1にした。対象外の3系・5系は維持し、旧APIを使うESLintプラグインやOpenAPIツールには一律のメジャー更新をかけない。
- 使用箇所のglob / globSync / Minimatch APIを確認し、Lint、型チェック、SSGテスト69件、WPスキーマテスト2件、Storybookビルドが成功。`USE_WP_MOCK=true` によるOpenNextビルドも成功し、詳細31件と `.open-next/worker.js` を生成した。
- 更新後の監査は0件。`npm ci --ignore-scripts` によるロックファイルからの再インストールも成功し、監査0件を再現した。実WPでの全件ビルドとCloudflareへのデプロイは未実施。
- インストール時の `ERESOLVE overriding peer dependency` は別件。ESLint 10に対し一部プラグインのpeer指定が9系までとなっているため出る警告で、今回の脆弱性17件とは区別する。Lintは成功しているが、peer指定の不一致そのものは未解消。

### 同日のoverrides適用範囲の見直し

全体へ一律に固定する指定を減らし、必要な依存元・脆弱なバージョン範囲だけに適用する。

| 指定 | 判断・理由 | 撤去の条件 |
| --- | --- | --- |
| `openapi-typescript.typescript: "$typescript"` | 全体の `typescript: "^6"` を撤去し、このツールだけに限定。7.13.0のpeer指定は `^5.x` のため、指定を完全に外した一時環境ではERESOLVEで依存解決に失敗した。`$typescript` でプロジェクトのdevDependenciesを参照し、バージョン指定の二重管理を避ける。正式なTS6対応を示す指定ではなく、生成結果を検証した暫定措置。 | openapi-typescriptがTS6をpeer指定に含めた後、overrideなしでインストール・型生成が成功すること。 |
| `glob@>=9 <14.0.2: "14.0.2"` | 全体固定を、アドバイザリの影響範囲に限定。将来、依存元が安全な新バージョンへ更新しても14.0.2へ戻さない。 | OpenNext・node-minify・Storybookの依存解決で影響範囲のglobがなくなること。 |
| `minimatch@>=7 <11.0.1: "11.0.1"` | 既に脆弱な範囲に限定されているため維持。3系・5系を巻き込まない。 | ESLint・typescript-eslint等が安全なバージョンを指定し、overrideなしでも監査0件になること。 |
| `miniflare["undici@>=7 <7.30.1"]: "^7.30.1"` | Miniflare内の古い7系だけに限定。安全な将来バージョンを上書きせず、修正済み7系の更新を許可。現在のMiniflare 5.20261012.0-betaはundici 7.29.1を固定指定するため撤去できない。 | Miniflare側の固定指定が修正済みバージョンに更新され、overrideなしでも監査0件になること。 |

限定した構成は一時ディレクトリで依存解決と監査0件を確認してから適用した。解決済みのパッケージバージョンとlockfileに変更はなく、引き続きglob 14.0.2 / minimatch 11.0.1 / undici 7.30.1 / TypeScript 6.0.3を使用する。依存元自体のメジャー更新や `--force` は行っていない。

適用後の `npm install --ignore-scripts` は成功し、監査0件を維持。`npm run lint`、`npm run typecheck`、`npm run wp:gen-types` も成功し、生成型の差分はなかった。同じ解決バージョンで実施済みのStorybook / OpenNextビルド結果は上記を参照。

### 同日のESLint peer依存・非推奨警告の追加調査

- `eslint-plugin-import` 2.32.0、`eslint-plugin-jsx-a11y` 6.10.2、`eslint-plugin-react` 7.37.5は公開最新版でもpeer指定がESLint 9系まで。ESLint 10.13.0との `ERESOLVE overriding peer dependency` は監査の脆弱性とは別の互換性警告。
- ESLint 9.39.5へそろえる試験ではpeer警告が消え、Reactルールの無効化を外してもLintは成功した。ただし9.39.5自体が非推奨で、[公式サポート情報](https://eslint.org/version-support/)では9系は2026-08-06にEOLとなっているため、採用せず元の10系と既存設定に戻した。
- 警告を隠すためのpeer指定の強制overrideや `--legacy-peer-deps` は追加しない。10系を正式サポートする上流更新、またはプラグイン構成の別途移行が必要。
- `node-domexception@1.0.0` は `@opennextjs/cloudflare@1.20.16 → cloudflare@4.5.0 → formdata-node@4.4.1` 経由の間接依存。ブラウザコードでの直接使用ではなく、npm上の非推奨通知。Cloudflare SDK最新7系は当該依存を持たないが、OpenNextが使う4系からのメジャー強制変更は今回行わない。

### 同日の依存元更新とundici override撤去

公開版の依存指定をnpmレジストリで確認し、互換性のある更新を適用した。

| パッケージ | 変更前 | 変更後 |
| --- | --- | --- |
| Next.js | 16.4.3 | 16.4.5 |
| eslint-config-next / @next/eslint-plugin-next | 16.4.3 | 16.4.5 |
| Wrangler | 4.151.0 | 4.158.0 |
| Miniflare | 5.20261012.0-beta | 5.20261104.0-beta |
| workerd | 1.20261012.1 | 1.20261104.1 |

- OpenNext Cloudflareの解決済みバージョンは最新版1.20.16を維持し、package.jsonの下限指定も `^1.20.16` に更新した。Next.js 16.4.5はこの版のpeer要件 `>=15.5.29 <16 || >=16.4.5` を満たす。
- 新しいMiniflareはundici 7.30.1を固定指定するため、`miniflare` 配下のundici overrideを削除した。強制指定なしで修正済みバージョンを解決できる。
- 残すoverrideはopenapi-typescript内のTypeScript、脆弱範囲のglob・minimatchの3つ。これらの依存元には撤去できる対応版がなかった。
- 最新eslint-config-next 16.4.5も同じ3プラグインの旧peer指定に依存するため、ESLint 10との警告は残る。OpenNext 1.20.16もCloudflare SDK `^4.4.1` を指定し、最新4系4.5.0がnode-domexceptionを間接使用するため、非推奨警告も残る。SDK 7系やnode-minify 11系を上流の指定を無視して強制適用しない。
- `npm update next eslint-config-next @opennextjs/cloudflare wrangler --ignore-scripts` は成功し、監査0件を維持した。型チェック、Lint、SSGテスト69件、WPスキーマテスト2件、Storybookビルドは成功。
- `USE_WP_MOCK=true` のOpenNextビルドも成功し、詳細31件と `.open-next/worker.js` を生成した。実WPでの全件ビルド、Workersへのデプロイ、実環境での配信確認は未実施。

同日、ユーザー指示でeslint-plugin-importを依存ツリーから削除した。eslint-config-nextは個別のプラグイン構成へ置き換えている。セキュリティ評価・構成変更・互換性措置の詳細は[ESLintプラグイン調査ログ](../log/2026-11-07-eslint-plugin-security-review.md)を参照。

## 2026-11-18 Node.js 24.22.3へのセキュリティ更新

- [2026-11-11のNode.jsセキュリティリリース](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases/)で24系の修正版24.22.3が公開された。従来の24.22.1には今回修正された脆弱性が残るため、[24.22.3の公式リリース](https://nodejs.org/ja/blog/release/v24.22.3)へ更新した。
- `.node-version`、`package.json` の `engines.node`、lockfileのルートエンジン指定、READMEのローカルPATH例を24.22.3へ統一した。GitHub Actionsは既存の `node-version-file: package.json` を通じて同じ版を使用する。npmは11.11.0を維持し、依存パッケージの解決バージョンは変更していない。
- ローカルのmacOS arm64環境には公式バイナリをSHASUMS256で照合して追加し、シェルとHuskyのPATHを新しいインストール先へ更新した。既存セッションでは旧PATHが引き継がれるため、検証コマンドには新しいPATHを明示した。新しい対話ログインシェルでNode.js 24.22.3 / npm 11.11.0を確認した。
- Node.js 24.22.3 / npm 11.11.0で `npm ci --engine-strict`、型チェック、Lint、SSGテスト69件、WPスキーマテスト2件が成功した。SSGテストはサンドボックス内のlocalhost待受制限（`listen EPERM`）により一度失敗し、制限外での再実行で全件成功した。
- インストール時のnpm監査は0件。既存の間接依存 `node-domexception@1.0.0` の非推奨警告は残る。本番ビルド、GitHub Actionsの実行、Cloudflareへのデプロイは未実施。

## 2026-12-03 `/_next/static` の長期キャッシュ設定

- PageSpeed Insightsで、本番の `/_next/static/*`（JS・CSS・フォント）が `Cache-Control: public, max-age=0, must-revalidate` で配信され、ブラウザに残らないと指摘された。Workers Static Assetsの既定値で、OpenNext側の設定は無かった。
- OpenNextの推奨（`opennextjs-cloudflare migrate` が生成する内容と同じ）に従い、`public/_headers` に `/_next/static/*` → `public,max-age=31536000,immutable` を追加した。`public/` はビルド時に `.open-next/assets` へコピーされ、Workers Static Assetsが `_headers` を読む。
- 対象はファイル名にハッシュを含む `/_next/static` のみ。`/media/` は `src/pages/api/media/[...path].ts` の `CACHE_CONTROL` で別に管理しており、今回は変えていない。
- 再訪問時の読み込みが速くなる変更で、初回訪問を測るPSIのラボ値（Speed Index）にはほぼ効かない。デプロイ後の実ヘッダー確認は未実施。

## 2026-12-04 `/media/*` 画像を Cloudflare Images バインディングで縮小する

- PSI（2026-12-04 0:02 計測）で、TOPのカード画像が表示 270×382 程度に対し 640×960 前後の原寸で配信され、自社画像だけで約 3.4 MB（削減見込み 2.8 MB）を占めていた。ネットワーク合計 6.3 MB が低速 4G の模擬計測で LCP 19.3 秒の主因と判断した。
- `/_next/image`（OpenNext の画像最適化）は使わない。OpenNext は相対URLを `env.ASSETS`（静的アセット）からしか取得せず、`/media/*`（api/media 経由・`X-Origin-Secret` 必須）を扱えないため。`remotePatterns` で cms を直接指定すると cms のホスト名が HTML に出る。
- 代わりに `next/image` のカスタムローダーが `/media/*?w=<幅>` を srcset に並べ、`pages/api/media/[...path].ts` が WP から取得した画像を `env.IMAGES`（wrangler の `images` バインディング）で WebP に縮小して返す。原寸が指定幅以下なら `info()`（課金対象外）で判定して原画像を返す。
- 課金: 「元画像 × 変換パラメータ」の組み合わせを暦月ごとに1回数える（format・quality は含まない）。Free は月5,000件まで無料で超過分は失敗、Paid は5,000件込み＋$0.50/1,000件。幅は `src/libs/media/imageWidths.ts` の7種に限定し、一覧外の `w` は縮小しない。
- `next dev` には Cloudflare コンテキストが無いため縮小せず原画像を返す。`wrangler dev`（ローカルの低精度シミュレーター）で `info` / `input().transform().output()` の動作を確認した（1000px・315 KB の WebP → 幅256px・20 KB）。本番での縮小・課金件数・Workers プランでの利用可否は未確認。
- 幅指定のGETでバインディング未設定や一時的な変換失敗が起きた場合は、原画像を `Cache-Control: no-store` で返す。同じURLを再取得したときに変換を再試行できる。変換成功と変換不要の場合は既存の30日キャッシュを適用する。幅指定のHEADは変換を起動せず、応答もキャッシュしない。

## 2026-12-07 Next.js 16.5.0 のデプロイ後に Worker が HTTP 500 を返した

- PR #323 のマージコミット `94eaaba` で Next.js と ESLint プラグインが 16.5.0 に更新された。OpenNext Cloudflare のロックバージョンは 1.20.19。運用調査では、同コミットの日次デプロイが 10:23 JST に成功した後、静的アセットは HTTP 200、Next.js を通るページ・API は `x-opennext: 1` 付きの HTTP 500 だった。WordPress REST は記事を返していた。[PR #323](https://github.com/katsun0921/katsumascore-front/pull/323)
- 報告された応答は、workerd で `functions-config-manifest.json` の dynamic require が失敗する上流報告と一致する。本番 Worker の例外ログは未照合。[OpenNext Issue #1530](https://github.com/opennextjs/opennextjs-cloudflare/issues/1530)
- 復旧用に Next.js と ESLint プラグインを 16.4.6 に固定し、Dependabot の 16.5 系更新を保留する。デプロイ直後に本番の `/ja` を GET し、短い再試行後も HTTP 200 が返らなければ GitHub Actions を失敗にする。
- 緊急復旧では Cloudflare Workers の Deployments で直前の正常バージョンへ切り戻し、`/ja` の応答を確認する。切り戻し後も、修正前のコミットから定期デプロイが実行されると再発する。Next.js 16.5 系を再導入する際は対応版アダプターを使用し、`npm run preview` で `/ja` と SSG 記事を確認する。[OpenNext リリース](https://github.com/opennextjs/opennextjs-cloudflare/releases)

## 2026-12-10 Node.js 24.24.0へのセキュリティ更新

- [2026-12-09のNode.jsセキュリティリリース](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)で24系の修正版24.24.0が公開された。従来の24.22.3にはhttp2・tls・crypto（High 4件を含む16件のCVE）の脆弱性が残るため、[24.24.0の公式リリース](https://nodejs.org/en/blog/release/v24.24.0)へ更新した。
- `.node-version`、`package.json` の `engines.node`、lockfileのルートエンジン指定、READMEのローカルPATH例を24.24.0へ統一した。GitHub Actionsは既存の `node-version-file: package.json` を通じて同じ版を使用する。
- `packageManager` は自動更新で `npm@11.21.3` になっていたが、`engines.npm` が11.11.0のまま残り、`npm ci --engine-strict` が `EBADENGINE` で失敗した。24.24.0に同梱のnpmも11.21.3のため、`engines.npm` とlockfileのルート指定を11.21.3へそろえた。依存パッケージの解決バージョンは変更していない。
- クラウドのLinux x64環境で公式バイナリをSHASUMS256で照合して取得し、Node.js 24.24.0 / npm 11.21.3で `npm ci --engine-strict`、型チェック、Lint（エラー0件、警告311件）、WPスキーマテスト5件、SSGテスト69件が成功した。
- インストール時のnpm監査は10件（moderate 5・high 4・critical 1）を報告した。依存パッケージ由来でNode更新とは別件のため、今回は対応していない。本番ビルド、GitHub Actionsの実行、Cloudflareへのデプロイ、ローカルmacOS環境のNode更新は未実施。

### 同日：開いている依存更新PRの取り込み（Storybook 11を含む）

Node更新と同じブランチで、開いていた依存更新PRをまとめて取り込んだ。

| PR | 内容 | 対応 |
| --- | --- | --- |
| #327 | パッケージ自動更新（minor/patch）。`@opennextjs/cloudflare` 1.20.19→1.20.20、`domutils` 4.1.1→4.1.2、`chromatic` 18.16.0→18.17.0、`lint-staged` 17.6.3→17.7.0、`playwright` 1.65.1→1.65.2、Storybook系 10.6.9→10.6.10 | 取り込んだ。Storybook系は下の11へ上げたため10.6.10は経由しない。`chromatic` は解決結果が18.18.1になった |
| #324 / #325 / #326 | Storybook 10.6.9→11.0.2（major）。`@storybook/addon-vitest`・`@storybook/addon-docs`・`storybook` を1つずつ上げるPR | 1つずつでは他のStorybookパッケージのpeer（`storybook@^10.6.9`）と衝突し、CIの `npm ci` が `ERESOLVE` で失敗していた。`storybook`・`@storybook/addon-docs`・`@storybook/addon-links`・`@storybook/addon-vitest`・`@storybook/react-vite`・`eslint-plugin-storybook` をまとめて11.0.3へ上げて解消した |
| #313 | TypeScript 6.0.3→7.0.2（major） | 見送り。最新の `typescript-eslint` 8.75.0でもpeerが `typescript >=4.8.4 <6.1.0` で、`npm ci` が `ERESOLVE` で失敗する。`typescript-eslint` がTypeScript 7に対応してから再検討する |

- Storybook 11では、従来Storybookが個別に依存していた `@testing-library/*`・`@vitest/expect` 3系などが本体に同梱され、lockfileから外れた。既存のlockfileに残る10系の解決結果に引きずられて `npm install` が衝突したため、lockfileからStorybook系の項目を除いて再解決した。ストーリーは `@storybook/react-vite` からの型importだけで、設定ファイル（`.storybook/main.ts`・`vitest.config.ts`）の変更は不要だった。
- Node.js 24.24.0 / npm 11.21.3で、CIのtestジョブと同じ手順（`npm ci`、Lint、Stylelint、型チェック、SSGテスト69件、WPスキーマテスト5件、`wp:gen-types` の差分なし、Storybookビルド）と、ESLint設定テストが成功した。`USE_WP_MOCK=true` のOpenNextビルドも成功し、詳細31件と `.open-next/worker.js` を生成した。
- CIでは実行していないStorybookのストーリーテスト（`vitest --project storybook`）も、環境のChromiumを指定する一時設定で109ファイル・489件が成功した。
- npm 11.21.3では、`@parcel/watcher`・`esbuild`・`workerd` のinstall scriptが `allowScripts` 未設定として警告される。今回の検証ではビルドに支障はなかった。
- npm監査は9件（low 1・moderate 4・high 3・critical 1）。実WPを使うURL漏えい検査（e2e）、GitHub Actionsの実行、Cloudflareへのデプロイは未実施。

### 同日：`@opennextjs/cloudflare` 1.20.20でWorkerのHTTP 500が再発しないかの確認

2026-12-07のHTTP 500（Next.js 16.5.0とOpenNext 1.20.19の組み合わせ）を受けて、今回の更新で同じ障害が起きないかを確かめた。

- Next.jsは `16.4.6`、`@next/eslint-plugin-next` も `16.4.6` の固定のままで、今回のブランチでは変えていない。Dependabotの `ignore` でも16.5系は除外されている。
- 原因の [OpenNext Issue #1530](https://github.com/opennextjs/opennextjs-cloudflare/issues/1530)（Next.js 16.5.0で `functions-config-manifest.json` の動的requireが失敗し、全リクエストがHTTP 500になる）は、PR #1533で修正されてクローズ済み。修正は今回取り込んだ1.20.20に含まれる（[OpenNextリリース](https://github.com/opennextjs/opennextjs-cloudflare/releases)）。今回はNext.js 16.4.6のままなので、この修正には依存しない。
- 1.20.20は `@opennextjs/aws` 4.2.2への更新と、Server Actionsの転送、skew protection、native addonを含むパッケージのビルドなどのパッチ修正。
- ローカルのworkerd（`wrangler dev`、実行時も `USE_WP_MOCK=true`）で検証した。`USE_WP_MOCK=true` でOpenNextビルド後、`opennextjs-cloudflare populateCache local` で事前生成キャッシュ84件を投入してから起動した。
- 同じ手順で `origin/main`（OpenNext 1.20.19）も起動し、24のURLで応答を比べた。
  - ページ（`/ja`・`/en`・一覧・SSG記事・季節まとめ・VOD・検索・about）、sitemap、API（`hello`・`search`・`high-score`）はどちらもHTTP 200。`x-opennext: 1` 付きのHTTP 500は1件もなかった。
  - HTTPステータスとcontent-typeは24件すべてmainと一致した。本文サイズの違いは、`/ja` がビルドIDとヒーロー欄の記事の並び（ビルドごとに入れ替わる）、`/api/high-score` が呼び出しごとにランダムな内容になることによるもので、更新による差ではない。
  - 存在しない動的ルート（`/ja/vod/<存在しないslug>` など）は、mainと同じくHTTP 404で、本文は `This page could not be found` だけ（28バイト、content-typeなし）。この文書冒頭の未解決の問題で、今回の更新では改善も悪化もしていない。`/ja/404` はカスタム404を表示する。
- 実WPのデータでの確認と、本番Workersでの確認は未実施。マージ後の日次デプロイでは、既存の「本番の日本語トップが HTTP 200 を返すことを確認」ステップが `/ja` を検査する。
## 2026-12-03 モバイルTOPの静的ファイルと画像のブラウザーキャッシュを確認

- `/ja` の Lighthouse 13.6.0 モバイル計測（JST 00:43）は Speed Index 18.2秒、LCP 33.4秒だった。「効率的なキャッシュ保存期間」の推定削減量2,766 KiBのうち、`/media/` の画像35件が約2,742 KiBを占めた。[PageSpeed Insights の計測結果](https://pagespeed.web.dev/analysis/https-katsumascore-blog-ja/ig54i1eo77ter9v8d3t370?form_factor=mobile)
- 公開TOPから参照された `/_next/static/` の WOFF2・CSS・JavaScript を1件ずつGETしたところ、`CF-Cache-Status: HIT` と `Cache-Control: public, max-age=0, must-revalidate` が返った。Workers Static Assets の既定値に一致し、ブラウザーは再利用前に再検証する。OpenNext の静的配信では `next.config.ts` の `headers()` は適用されず、現行ツリーの `public/_headers` とローカルビルド成果物の `.open-next/assets/_headers` はともに未作成だった。[Cloudflare の静的アセットヘッダー](https://developers.cloudflare.com/workers/static-assets/headers/)、[OpenNext のキャッシュ設定](https://opennext.js.org/cloudflare/caching#static-assets-caching)
- 対応候補は、`public/_headers` の `/_next/static/*` に `Cache-Control: public, max-age=31536000, immutable` を設定すること。ビルド後の `.open-next/assets/_headers` と、配信後のGET応答で確認する。
- `/media/` の代表画像のGETでは `max-age=3600, s-maxage=86400, stale-while-revalidate=86400` が返り、画像APIの成功応答の設定と一致した。URLをバージョン化できる画像からブラウザーTTLを30日に延ばす案を検討する。キャッシュ設定の変更と変更後の再計測は未実施。

### 2026-12-04 本番反映後の確認

- PR #316〜#320 の反映後、`/ja` のモバイル計測（JST 00:02、Lighthouse 13.6.0）でキャッシュ保存期間の推定削減量は 2,766 KiB から 24 KiB に減少した。残りは外部配信のリソース7件だった。[PageSpeed Insights の再計測](https://pagespeed.web.dev/analysis/https-katsumascore-blog-ja/pspbygylk12vrn94p4k4sv?form_factor=mobile)
- 再計測で取得されたCSS `/_next/static/css/bed1da8504d0d6f8.css` と画像 `/media/2025/11/Look-Back.webp` を本番でGETし、どちらもHTTP 200を確認した。CSSは `Cache-Control: public,max-age=31536000,immutable`、画像は `Cache-Control: public, max-age=2592000, s-maxage=86400, stale-while-revalidate=86400` だった。

## 2026-12-04 TOPカード画像の縮小配信（WordPress・フロント）

モバイル版 `/ja` の再計測では Speed Index が18.2秒から9.7秒、LCP が33.4秒から19.3秒に短縮した。画像転送量は約3.6 MiBで、Lighthouse は TOP カード32件に約2.7 MiBの削減余地を示した。[PageSpeed Insights の再計測](https://pagespeed.web.dev/analysis/https-katsumascore-blog-ja/pspbygylk12vrn94p4k4sv?form_factor=mobile)

| 対象 | 変更 | 2026-12-04の確認状況 |
| --- | --- | --- |
| WordPress テーマ | 幅480px・縦横比維持の `card` を `add_image_size('card', 480, 0, false)` で登録。現行フロントは、通常投稿 REST の `media_details.sizes` から幅480px以上かつ原寸未満で、縦横比の差が2%以内の最小画像を選ぶ。 | PR はマージ済み。本番テーマの SFTP 反映は未確認。本番 REST で確認した既存の代表画像7件では `card` が欠落していた。[WordPress PR #139](https://github.com/katsun0921/katsumascore_wordpress_theme/pull/139) |
| フロント | `next/image` のカスタムローダーが `/media/*?w=<幅>` の `srcset` を生成し、画像プロキシが Cloudflare Images バインディングで縮小する。WordPress の `card` がある画像はそれを元にでき、縮小版が未生成の画像にも幅指定を適用できる。 | PR はオープン。代表画像の本番GETでは幅指定なしと `?w=256` が同一内容（190,982バイト）だった。変換後の本番レスポンスは未確認。[フロント PR #321](https://github.com/katsun0921/katsumascore-front/pull/321) |

『超高速！参勤交代 リターンズ』（添付ID `15426`）は原寸640×905、`medium` が212×300、`index` が512×512だった。`medium` は幅の下限を満たさず、`index` は縦横比の条件から外れるため、通常投稿由来のカードは原寸を参照していた。「上映中」とキュレーション枠は専用 REST API が `large` を指定する。これらの枠ではフロント側の `/media` 縮小が効くことも確認対象に含める。[代表画像の REST 応答](https://cms.katsumascore.blog/wp-json/wp/v2/media/15426) · [上映中 API](https://github.com/katsun0921/katsumascore_wordpress_theme/blob/f3171d4/inc/api-theater-list.php#L184-L193) · [キュレーション API](https://github.com/katsun0921/katsumascore_wordpress_theme/blob/f3171d4/inc/api-home-curated.php#L633-L653)

### 反映時の確認手順

1. WordPress テーマを SFTP で反映した後、対象の既存添付画像に `card` を生成する。代表画像1件から始める場合は `wp media regenerate 15426 --image_size=card --only-missing --skip-delete` を使う。REST の `media_details.sizes.card.width` が480であること、TOP の ISR 再生成後に通常投稿由来の対象カードが縮小版URLを参照することを確認する。[WP-CLI の公式手順](https://developer.wordpress.org/cli/commands/media/regenerate/)
2. フロント PR #321 の修正で、変換に失敗して原画像を返す場合は `Cache-Control: no-store` を使い、同じ URL への次回 GET で変換を再試行できるようにした。変換成功時や元画像が指定幅以下の場合は既存の長期キャッシュを適用する。幅指定付き HEAD は変換せず `no-store` で返す。ローカルの画像APIテスト10件で確認した。[フロント PR #321](https://github.com/katsun0921/katsumascore-front/pull/321)
3. フロント反映後、モバイルの通常投稿・上映中・キュレーションの各枠から代表カードを1件ずつ選び、`srcset` と実際に取得された `currentSrc` を確認する。幅指定なしと `?w=256` の応答をGETで取得し、画像の実寸とバイト数を比較する。モバイル PSI を再計測し、画像転送量、Speed Index、LCP を上記の基準と比較する。

WordPress の `card` 再生成手順は、マージ済みの #139 に続く後続PRで、対象の添付IDと画像サイズを限定する手順に更新した。本番での画像再生成は運用作業として残っている。[WordPress PR #140](https://github.com/katsun0921/katsumascore_wordpress_theme/pull/140)

### フロント PR #321 の本番反映後

- 2026-12-04 01:10 JST のモバイル計測（Lighthouse 13.6.0）では、00:02 の計測に比べ、`/media/` の画像転送量が3.36 MiBから1.42 MiBに減った。画像42件が幅付きURLを取得し、そのうち35件は `w=384` だった。TOPカード画像の推定削減余地は約2.69 MiBから約0.53 MiBに縮小した。Speed Index は9.7秒から7.4秒、LCP は19.3秒から8.1秒になった。いずれも各時点1回のラボ計測。[PageSpeed Insights の計測結果](https://pagespeed.web.dev/analysis/https-katsumascore-blog-ja/ak4t9nfevcamc1q90uz0ey?form_factor=mobile)
- 『超高速！参勤交代 リターンズ』を本番でGETした。原寸は640×905・190,982バイト、`?w=384` は384×543・52,836バイト、`?w=256` は256×362・28,876バイトだった。3件とも HTTP 200、画像成功時のブラウザーTTLは30日。添付ID `15426` の WordPress REST に `card` は引き続き無く、この画像はフロントの変換で縮小されていることを確認した。[WordPress REST の代表画像](https://cms.katsumascore.blog/wp-json/wp/v2/media/15426)
- CLS は0.462で、うち0.458は前回と同じメイン領域のシフトだった。次の計測ではヘッダー付近の自動広告の配置を見直した後、このシフトが発生するかを確認する。
