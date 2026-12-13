# サヨ（AI映画店主）UI Todo（案G）

2026-12-12更新。全体計画は[phases.md](https://github.com/katsun0921/katsumascore-ai-chat/blob/main/docs/phases.md)の1c-2（G1〜G10）、受け入れ条件は[フロント実装手順書](sayo_chat_front_guide.md)を参照する。手順書の正本はai-chatの`docs/front-implementation-guide.md`。初回同意（G11）は[フロント仕様](sayo_chat_spec.md)の§3.1を参照する。

## 前提

- UIは案G：TOP・リストのカードの「要約」と「何を観ようか迷ったら」から要約モーダルを開き、「詳しく知りたい」でノベル風の全画面に切り替える。仕様は[`sayo_chat_spec.md`](sayo_chat_spec.md)。
- G1（部品とStorybook）は[#298](https://github.com/katsun0921/katsumascore-front/pull/298)で実装済み。G2・G6・G7・G11の進捗は下の作業一覧を参照する。
- ローカルでは[開発者ツール](dev_tools_box.md)の「UI確認（mock）」を使う。実APIとの接続はG10で確認する。
- `src/pages/api`に`chat`は作らない（`/api/chat/*`はRouteでai-chatのWorkerに先に届く）。

## 決まっていること（作り直さない）

- 合言葉の入力欄は出さない。middlewareも作らない。参加URL（`/api/chat/join#key=…`）はai-chat側のページが受け、ブラウザが`POST /api/chat/session`を呼んでCookie（`ks_chat`、HttpOnly）を設定し、`/ja`へ移る。フロントは合言葉を持たない・保存しない。
- 参加済みかどうかは`GET /api/chat/session`（`{joined, remaining}`。`fetch`は`cache: 'no-store'`）で確かめる。参加していない間は、要約・候補ボタンと「詳しく知りたい」を無効にして案内文を出し、通信しない。
- 参加済みで現行版の規約に未同意なら、要約・候補・自由入力の操作を保留し、同意後に実行する。同意前に利用回数を数える通信を始めない。
- 要約・候補は`POST`で、フロントが`requestId`を発行する。同じリクエストを再試行する場合は、同じ`requestId`を使う。成功応答の`remaining`を表示に使う。
- 数え方：要約は新たに取得して成功するたびに1回（開いている間は再利用。閉じて開き直す・再読み込みで取り直せば1回）。候補は押して成功するたびに1回（同じ条件の押し直しも数える。取得済みの再表示は0回）。「詳しく知りたい」の画面遷移は0回。ノベルの自由入力は`/message`の成功1往復で1回。0件・失敗・承認済み要約なしは0回。
- 上限：全アバター合算でsid30回・IP60回/JST日。`429 limit_user`は残り0。
- 止める範囲：`paused`・`health.enabled: false`は、LLMを使う操作（自由入力など）だけ止める。残り0は、回数を数える操作すべてを止める。要約・候補は`/health.enabled`だけで止めず、APIの応答に合わせる（`503 disabled`で止まる。LLMの日次予算切れだけなら、枠に空きがある限り使える）。
- `session_expired`は理由を区別しない。自動の再送はしない。「参加URLをもう一度開いてください」と案内し、ボタンを無効にする。

## 作業（G2〜G12）

### 1. G2 #298の直し

- [#310](https://github.com/katsun0921/katsumascore-front/pull/310)で表情を`MessageResponse.expression`に揃えた。送信待ちの`thinking`は画面で表示する。
- #310で`SayoClient`に参加確認を追加した。未参加と参加確認失敗時は、案内を出して操作を無効にする。
- #310で要約の混在と映画リストの範囲をコード上で確認した。ネタバレの履歴（伏せ表示と開示）は#298で実装済み。

### 2. G4 本番の`SayoClient`

- 2026-12-12に`src/libs/api/sayoChat.ts`を実装し、G8で対象ページに接続した。テストは`npm run test:sayo-chat`。決まりは[フロント仕様](sayo_chat_spec.md)の§7.4。
- **残り（ai-chat待ち）**：参加確認・要約・候補のAPIは、ai-chatにまだ実装もスキーマも無い。フロントは仮の形（フロント仕様§8）で作ったので、スキーマが決まったら合わせる。候補は、パスと、候補ボタンの文言から気分タグへの対応も未定。

### 3. G6 ローカル確認用のモック

- #310で[開発者ツール](dev_tools_box.md)とサヨのモックシナリオを実装した。開発サーバーの既定はモックで、本番では`useSayoClient`が本番用クライアントを選ぶ。API疎通確認はG10で有効にする。
- 本番ビルドからモック・開発者ツールを外し、表示オフでは入口・要約ボタンを含むサヨのJS・CSSを配信しないようにした（2026-12-12）。
  - JS：`SayoEntry`・`SayoCardAction`・`SayoGate`の公開入口（`index.ts`）と`SayoRoot`が、表示オフの本番では中身を読み込まない。モックは開発サーバー用の`SayoDevelopmentProvider`だけが使う。
  - CSS：サヨと開発者ツールのSCSSを`_sayo-component-styles.scss`・`_devtools-component-styles.scss`に分けた。色トークンは`_sayo-tokens.scss`のmixinに移した。Tailwindのユーティリティは`production-tailwind-sources.cjs`が、表示オフの本番ではサヨの部品から生成しない。
    - 本番ビルド：サヨのSCSSは`SayoProvider.module.scss`（CSS Modules）が読み込み、サヨのJSと同じチャンクで配信する。`SayoProvider`が`<html>`に`.scope`を付けて効かせる。表示オンでも、サヨを使わないページには届かない。`@keyframes`の名前は`sayo-css-module.cjs`（本番だけのPostCSS）が変えないようにする。
    - 開発サーバー・Storybook：Turbopackは単独の`:global`を扱えない（Next.js 16の文書）ため、`$load-sayo-styles-globally: true`で全ページ共通のCSSとして読み込み、CSS Modulesの中身は空にする。
  - 確認：サヨの公開入口をすべて使う一時ページを置き、`next build --webpack`をオン・オフで実行して配信物（`.next/static`）を調べた。
    - オフ：サヨのUI・モック・開発者ツールのJSは0件、サヨのクラス・色トークンを含むCSSも0件。ページのJSは空の部品だけ（781バイト）。
    - オン：サヨのJSと、サヨのCSS（32.6KBの別ファイル。全ページ共通のCSSには入らない）が入り、モック・開発者ツールは0件。全ページ共通のCSSはオフと同じ大きさ。
    - `next start`のブラウザ確認：オンは入口・要約ボタンが表示され、参加確認（`GET /api/chat/session`）を1回送る。TOP（サヨなし）はサヨのCSSを読み込まない。オフはページ本体だけが出て、サヨのチャンクの読み込みも`/api/chat`への通信も無い。
    - 開発サーバー：モックで入口・要約・同意画面（アニメーションを含む）と開発者ツールが表示される。
  - サヨの顔の画像：`src/middleware.ts`の`matcher`が`/images/`を外していなかったため、`next dev`・`next start`では`/ja/images/…`へ転送されて404になっていた。対象から`images/`を外した（本番のWorkersは静的ファイルを先に返すので200だった）。

### 4. G3 会話ログと書き出し

- ノベル画面で応答が表示された往復をメモリで並べる。「この回答をコピー」「会話をすべてコピー」で、手順書2.6のシート用10列・文を選べる。クリップボードが使えないときは読み取り専用の`textarea`に同じ内容を出す。
- 履歴と書き出しは、未開示のネタバレを同じ案内文で伏せる。シート用は改行・タブ・引用符を含むセルを維持し、数式と解釈される先頭文字を保護する。

### 5. G7 状態管理の確かめ

- 二重送信の防止、古い応答を捨てる、受付停止と残り0の分離は済。
- #310で`session_expired`後の送信を止め、参加URLの開き直しを案内するようにした。G7で期限切れ後の戻るボタンを「一覧に戻る」に揃えた。
- 要約・候補の`requestId`・`remaining`と、失敗時（期限切れ・残り0）の状態への反映はG4で実装した。実APIでの確認はG10で行う。
- `disabled`を受け取ったら、要約・候補・会話のすべてを止めて停止中の案内を出す。`limit_global`は受付終了と同じくLLMを使う操作だけ止める（G4のレビューで対応）。
- 残り0回ならカードの要約ボタンと入口の候補ボタンを無効にする。停止設定と残り0回が重なる場合は、回数上限を案内する。`limit_global`の応答で利用者の残り回数は更新しない。
- 同じ語句で検索し直したときも、前の検索の応答で現在の結果を上書きしない。

### 6. G9 テスト

- `npm run test:sayo-chat` で、クライアントの検証と200字の数え方に加え、書き出しの10列、内部情報の除外、ネタバレの扱いを確かめる。
- Playwrightは参加ページとai-chatを模擬して、未参加の無効表示、参加、質問、回答と記事カード、コピー、再読み込みによる履歴の消去を確認する。スマホではクリップボードが使えない場合も確認する。
- ローカルでは `USE_WP_MOCK=true NEXT_PUBLIC_SAYO_ENABLED=1 npm run build` でビルドし、`npm run start -- --hostname 127.0.0.1` で起動する。別の端末で `SAYO_E2E_URL=http://127.0.0.1:3000 npx playwright test tests/e2e/sayo-conversation.spec.ts` を実行する。実際の参加ページとスプレッドシートへの貼り付け確認（V7c）はG10で行う。

### 7. G5 表示・停止の切り替え（2026-12-12に変更：フロントのデプロイで行う）

- ~~WP側`/wp-json/v1/sayo-chat-status`と、Nextの`/api/sayo-chat-status`（30秒キャッシュ）~~ → WordPressのフラグは使わない。表示・停止は、ビルド時の環境変数`NEXT_PUBLIC_SAYO_ENABLED`・`NEXT_PUBLIC_SAYO_PAUSED`（`1`だけオン、未設定はオフ）で切り替える。仕様は[仕様書](sayo_chat_spec.md)の§4.1。
- 実装済み（2026-12-12）：
  - 環境変数は`SayoRoot`の1か所で読む。ページ本体は先に描き、本番の表示がオンのときだけサヨの処理を`SayoConnectedProvider`で遅延読み込みする。
  - `SayoClient.getStatus`・`SayoStatus`をやめ、停止は`SayoProvider`の`paused`で受け取る。`SayoPausedNotice`は既定文だけにした。
  - 開発者ツールの「通常」「停止中」「非表示」は`resolveSayoFlags`で反映する。Storybookは引数`paused`・`enabled`で再現する。
  - `deploy-cloudflare-workers.yml`で、Repository variables（`vars.SAYO_ENABLED`・`vars.SAYO_PAUSED`）を`NEXT_PUBLIC_SAYO_*`として渡す。
- 残り：GitHubのRepository variablesを登録する（本番で出すとき`SAYO_ENABLED=1`）。
- 作りかけていた中継API（#333）は閉じる。WP側のブランチ（`katsumascore_wordpress_theme`の`ccr-666d327f-w29w9v`）もマージしない。

### 8. G8 TOP・リストへの組み込み

- 日本語TOPと映画・アニメ・ドラマの一覧（2ページ目以降を含む）を`SayoRoot`に接続した。TOPはヒーロー直下、一覧はリード記事の上に入口を置き、カードの「要約」から同じ並びの作品へ送れる。
- `SayoEntry`・`SayoCardAction`・`SayoGate`の公開入口を使用する。カテゴリ一覧の候補ボタンは対象カテゴリを渡し、自由入力では全記事から探す。
- ページ本体はISRのまま配信する。模擬WordPressと模擬APIを使った本番ビルドで、対象ページの表示・要約・検索範囲と、表示オフでサヨ専用のJS・CSSが配信されないことを確認した。実APIでの疎通はG10で行う。

### 9. G10 本番での疎通確認（最後）

- 手順書5章のV1〜V8を、TOP・リストで確かめる。
- 本番TOPのCore Web VitalsでCLSを確認する。PCとスマホの初回表示で、サヨの表示オン・オフを比較し、参加確認のあとに入口が出たときのずれを記録する。測定結果を見て、入口の高さを先に確保するか、初期ビューポートの外へ入口を移すかを判断する。
- G4の本番用クライアントを用意し、ローカルから実APIへ接続する経路を決めてから、開発者ツールのAPIモードを有効にする。手順は[開発者ツールの文書](dev_tools_box.md)の9章を参照する。
- 前提：フロントのデプロイ、ai-chatのAPI追加の本番反映、承認済み要約のデータが本番の索引にあること、参加専用ページ`/api/chat/join`が本番にあること。どれかが欠けるとV3と要約・候補を確かめられない。
- V7（間違った鍵）は、IPの失敗回数が増える（1日10回で締め出し）ので1〜2回にとどめる。

### 10. G11 初回の利用規約への同意

- [#311](https://github.com/katsun0921/katsumascore-front/pull/311)で、規約を折りたたむ`SayoConsentModal`と、規約を最初から表示する`SayoConsentDialog`を実装した。組み込み時の採用パターンは未決。
- 同意時は`localStorage`の`katsumascore:sayo-consent`に規約の版だけを保存する。保存先が使えない場合は、そのページを開いている間だけメモリに保持する。同意操作で合言葉は発行しない。
- 限定公開の参加専用ページでも同じ規約に同意してもらう。ai-chat側の参加ページと規約の文面・版・保存キーを揃え、参加時に同意済みならTOP・リストでは再表示しない。詳細は[フロント仕様](sayo_chat_spec.md)の§3.1。

### 11. G12 利用状況の計測（GTM）（公開の直前）

- 2026-12-12に追加。利用者がどのAI機能（要約・候補ボタン・自由入力など）に注目して操作したかを把握するため、GTMのタグを埋め込む。
- 公開する直前のフェーズとして、G10の疎通確認のあとに行う。送るイベントの種類・名前・項目は、このフェーズで決める。
- いまのサイトは`src/pages/_app.tsx`でGA4（`gtag.js`）を直接読み込んでいて、GTMのコンテナは無い。GTMを新たに入れるか、既存の`gtag`にイベントを送るかも、このフェーズで決める。
- 「やってはいけないこと」に従い、合言葉・鍵を解析ツールに送らない。自由入力の本文・AIの回答・会話の本文も送らない（個人情報が入りうる。規約の「入力した内容の送信」の範囲を広げない）。

## 進め方の目安

1. ai-chatのスキーマ確定後のG4の調整（G6は2026-12-12に完了）
2. G3・G7・G9（モックで動かして試験する）
3. G5・G8（組み込み。表示・停止はフロントの環境変数）
4. G10（ai-chatの本番反映のあと）
5. G12（公開の直前。GTMで利用状況を計測する）

ai-chat側のAPIが本番に反映されるまでは、フロントの表示・操作をモックで確認する。G4の実行時検証はai-chatのスキーマに揃える。テスターへの案内は、G3の書き出し、G10の疎通確認、シートへの貼り付け確認（V7c）が済んでから行う。

## やってはいけないこと

- 合言葉・鍵をログ・ストレージ・解析ツール・URLに残さない。
- `src/pages/api/chat`を作らない。middlewareを作らない。
- `/health.enabled`だけで要約・候補を止めない。
- 自動の再送・再試行をしない。
- AIの回答をHTMLとして描画しない。APIの`status`から失敗の理由を推測して表示しない。
- ページ本体のISR・キャッシュを変えない。
- 人格・得意分野などの内部情報を表示や書き出しに出さない。
