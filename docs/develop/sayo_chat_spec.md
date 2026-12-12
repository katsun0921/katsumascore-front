# サヨ（AI映画店主）UI 実装仕様（案G）

> 2026-11-14 作成。採用案と実装方針の正本。
> 案の比較・検討の経緯は [`docs/develop/sayo_card_ui_design.md`](sayo_card_ui_design.md)、モックは `src/ui-proposals/sayo-chat/g-summary-novel.html`。
> 表示・停止の切り替えは、フロントのデプロイで行う（2026-12-12変更。§1の3・§4）。WordPress のフラグ API（`katsumascore_wordpress_theme` の `SAYO_CHAT_STATUS_API_SPEC.md`）は使わない。

---

## 1. 決定事項（2026-11-14）

| # | 決定 | 内容 |
|---|---|---|
| 1 | **案Gを採用** | 案D（カードの「要約」・迷ったら探す入口・要約モーダル）を土台に、「詳しく知りたい」で案C（ノベル風の全画面）へ切り替える |
| 2 | **サヨの部分はCSRで実装** | TOP（ISR）・リスト（ISR）のページ本体は変えない。サヨのUIはマウント後にブラウザから取得して描く |
| 3 | ~~**WordPress のフラグで表示を切り替える**~~ → **フロントのデプロイで切り替える**（2026-12-12変更） | 「サヨを表示する」（UI全体）と「会話を止める」（LLMだけ）の2つを、ビルド時の環境変数にする（§4.1）。表示がオフなら、サヨのコードを配信せず、ai-chat へも通信しない。切り替えにはデプロイが要る（WordPress の約1分より遅い）。WordPress のフラグとその中継 API は作らない |
| 4 | **実装はStorybookから** | 先に ui-parts・ui-section・features を Storybook で作り、見た目と状態を確かめてからページへ組み込む（§9） |

---

## 2. 対象と範囲

| 項目 | 内容 |
|---|---|
| 置くページ | TOP（`HomeTemplate`）と、カテゴリのリストページ（`ListTemplate`。例：映画） |
| 置かないページ | 記事詳細・固定ページ・検索・VOD・人物など、上記以外のすべて |
| 言語 | 初期は `ja` のみ（ai-chat の索引が `ja` の記事だけのため）。`/en` では出さない |
| 探す範囲 | TOPはすべての記事。リストの候補ボタンはそのカテゴリの記事だけ、自由入力はすべての記事（`/message` にカテゴリの絞り込みが無いため。§8の4）。画面の見出し・案内も、この範囲に合わせて書き分ける |

---

## 3. 画面の構成と流れ

```
TOP／リスト（ISR）
 ├─ 入口「何を観ようか迷ったら」（候補ボタン・自由入力）
 │    └─ 押す → 探した結果のモーダル ──「詳しく知りたい」→ ノベル画面（探す）
 │                 └─ 作品の「要約を聞く」→ 要約モーダル
 └─ 各カード右上の「要約」
      └─ 押す → 要約モーダル（前後の作品へ送れる）──「詳しく知りたい」→ ノベル画面（作品）
```

| 画面 | 内容 | LLM | 回数 |
|---|---|---|---|
| 入口 | 顔・問いかけ・候補ボタン（気分タグ）・自由入力 | 自由入力のみ | 自由入力のみ1回 |
| 要約モーダル | 承認済み要約（書き出し・要約・こんな方に・気分タグ）、「詳しく知りたい」、前後の作品、レビューを読む | なし | **減る**（2026-11-23決定） |
| 探した結果のモーダル | サヨの一言・結果（最大3件、各「要約を聞く」「レビューへ」）・ほかの気分・「詳しく知りたい」 | 候補ボタンはなし | 候補ボタンも**減る**（2026-11-23決定） |
| ノベル画面（作品） | 立ち絵・名前札つきウィンドウ・1文字ずつの返事・棚の作品・選択肢4つ・自由入力・履歴 | 選択肢と自由入力 | 1回ずつ |
| ノベル画面（探す） | 棚に結果を並べ「この作品の話を聞く」、ほかの気分で探し直す | 自由入力のみ | 自由入力のみ1回 |

- 要約モーダルには「もっと聞く」（チップ・入力欄）を置かない。会話はノベル画面に集める。
- ノベル画面の選択肢：「見どころをもう少し」「似た作品は？」「惜しいところは？」「結末を教えて（ネタバレ）」。
- ネタバレを含む返事（`spoiler: true`）は「ネタバレあり」の印と「表示する」を挟む。
- 戻り方：ノベル画面の「← 要約に戻る／結果に戻る」と Esc でモーダルへ、✕で一覧へ。

### 3.1 はじめて使う人への利用規約の同意（Phase 1c、2026-11-24）

- カードの「要約」・入口の候補ボタン・自由入力を**はじめて**押したとき、モーダルを開く前に同意画面（`SayoConsentModal`）を出す。
- 同意画面は2つのパターンを用意し、`SayoProvider` の `ConsentScreen` で選ぶ（2026-11-24）。どちらも props（`onAgree`・`onCancel`）と、規約の項目（`SayoConsentTerms`）・下部（`SayoConsentActions`）は共通。

  | パターン | 部品 | 規約の見せ方 | 開き方・閉じ方 |
  |---|---|---|---|
  | details（既定） | `SayoConsentModal` | `<details>`（「利用規約を読む」）で折りたたむ。画面が短い | `div role="dialog"`。Esc・背景のクリック・フォーカスの閉じ込めは自前（`libs/focusTrap.ts`） |
  | dialog | `SayoConsentDialog` | 折りたたまず、画面の中でスクロールして全文を読む | ブラウザの `<dialog>` を `showModal()` で開く。最前面への表示・背景の無効化・Esc・フォーカスの閉じ込めはブラウザ。Esc（`cancel` イベント）と背景のクリックは取り消しとして扱う |

  どちらを本番で使うかは未決（Storybook の `SayoProvider` の `FirstUse`／`FirstUseDialog` で比べる）。
- 規約の項目：AIの回答（誤りがありうる）／入力した内容の送信（外部のAIサービス。個人情報・秘密の値を入れない）／会話の保存（直近3往復までの本文を一時保存し、セッション開始から24時間で削除する。利用回数の集計に本文は含めない）／利用回数（要約・候補・会話の合計。日本時間0時に戻る）／ネタバレ／限定公開のテスト／同意の記録。
- チェックボックスに印を付けたときだけ「同意して始める」を押せる。押すと同意を保存し、押したボタンの操作（要約を開く・探す）をそのまま続ける。「今はやめる」・✕・Esc・背景のクリックでは何も開かず、押したボタンへフォーカスを戻す。
- **同意する前は、要約・候補の取得（利用回数に数える通信）を始めない。**
- 同意は `localStorage` のキー `katsumascore:sayo-consent` に、**規約の版（`SAYO_CONSENT_VERSION`）だけ**を保存する（質問・回答・合言葉・日時は保存しない。手順書6章の「質問・回答を `localStorage` に出さない」に反しない）。保存済みなら二度と出さない。規約の文面を変えたら版を上げ、もう一度出す。
- `localStorage` が使えないブラウザでは、ページを開いている間だけメモリで同意済みとする（再読み込みで、もう一度出る）。

#### 同意の保存先：localStorage と Cookie の比較（2026-11-24）

| 観点 | localStorage（採用） | Cookie |
|---|---|---|
| サーバーへの送信 | 送らない。ブラウザの中だけで読む | 対象のパスへの**すべてのリクエストに付く**（ページ・画像・API）。通信量がわずかに増える |
| ページのキャッシュ（ISR・Cloudflare）への影響 | なし | `Path=/` に置くと、ページのリクエストにも Cookie が付く。キャッシュの設定によっては、Cookie 付きのリクエストがキャッシュを通らない・分かれるおそれがある。避けるにはパスを絞る必要がある |
| 読めるタイミング | ブラウザで描いたあと（CSR）だけ。サヨのUIはもともと CSR なので困らない | サーバー（SSR・Worker）でも読める。ただし TOP・リストは ISR で利用者ごとに出し分けないので、サーバーで読めても使い道がない |
| ai-chat（Worker）での強制 | できない（Worker からは見えない） | `Path=/api/chat` にすれば、Worker で「同意の Cookie がない要求を断る」ことはできる。ただし利用者が自分で作れる値なので、同意の証拠にはならない |
| 有効期限 | 消されるまで残る。Safari（ITP）は、7日間サイトを訪れないと、スクリプトが書いた保存領域を消すことがある | `Max-Age` を決める必要がある。Safari（ITP）は、JavaScript で書いた Cookie の期限を**最長7日**に縮めるので、毎週のように同意画面が出直す（避けるにはサーバーの応答で `Set-Cookie` する仕組みが要る） |
| 別のタブへの反映 | `storage` イベントで、ほかのタブの表示もすぐ切り替わる | 変化を知らせる仕組みがない（`cookieStore` はブラウザの対応が限られる） |
| 規約の版の扱い | 版の文字列をそのまま保存し、違えば出し直す | 同じことはできる |
| プライベートブラウズ・データ削除 | 閉じる・消すと失われ、もう一度出る | 同じ |
| 実装の手間 | 小さい（読み書きと例外の処理だけ） | `SameSite`・`Secure`・`Path`・`Max-Age` の指定と、文字列の解析が要る |
| 既存の決まりとの関係 | 手順書6章の「質問・回答・合言葉を `localStorage` に出さない」には当たらない（保存するのは規約の版だけ） | ai-chat の参加 Cookie（`Path=/api/chat`・HttpOnly・署名つき）とは別に作ることになる。参加 Cookie はフロントから書けない |

**結論（2026-11-24、利用者決定）：同意のチェックの有無は localStorage に保存する。** 同意の表示を出し分けるだけで、サーバーで判定する必要がないこと、ISR のキャッシュに影響しないこと、Safari で7日ごとに出直さないことによる。一般公開（Phase 1b）で、同意していない要求を ai-chat 側で断る必要が出たら、ai-chat の応答で `Set-Cookie` する方式（`Path=/api/chat`）を、あらためて検討する。
- テスターのシートへの記入の同意（シート先頭の条件）とは別のもの。
- **合言葉との関係（2026-11-24、利用者決定）**：同意のチェックで ai-chat の合言葉を生成・発行しない（合言葉が画面に載ると誰でも参加でき、限定公開に反するため）。限定公開のあいだは、ai-chat の参加専用ページ（`/api/chat/join`）に同じ規約とチェックボックスを置き、「同意して参加する」で同意を取る。参加ページは同じオリジンなので、同じキー `katsumascore:sayo-consent` に規約の版を書き、TOP・リストではこの同意画面を出さない。この同意画面は、ブラウザのデータを消した人や、規約の版を上げたときのためのもの。版（`SAYO_CONSENT_VERSION`）と規約の文面は ai-chat の参加ページと揃え、変えるときは両リポジトリで同時に変える（ai-chat の `docs/front-implementation-guide.md` 1.1）。
- 一般公開（Phase 1b）では、同意画面から Turnstile を通して `/session` を呼び、同意と参加を一度で済ませる形を検討する（合言葉は使わない）。

---

## 4. 表示の条件（フラグと上限）

サヨのUIは、次の順に判定して出し分ける。

| 順 | 条件 | 表示 |
|---|---|---|
| 1 | ロケールが `ja` 以外 | 出さない |
| 2 | 表示の環境変数がオフ（`NEXT_PUBLIC_SAYO_ENABLED` が `1` 以外・未設定） | 出さない。サヨのコードを配信せず、ai-chat へも通信しない（§4.1） |
| 3 | 参加確認（`GET /api/chat/session`）が終わるまで・参加していない | 確認中は出さない。参加していなければ、要約・候補を止めて参加の案内を出す。出してから消すとちらつくため、確認が終わるまで場所も取らない |
| 4 | （欠番。旧：WordPress の `visible: false`） | — |
| 5 | 停止の環境変数がオン（`NEXT_PUBLIC_SAYO_PAUSED=1`） | 出す。要約・候補ボタンは使える。LLMを使う操作（自由入力・「詳しく知りたい」の質問）は送らず、フロントの既定の案内文を出す（案内文・再開予定は設定しない）。表情は `sorry` |
| 6 | ai-chat `/api/chat/health` が `enabled: false` | 5. と同じ表示（文は「本日の受付は終了しました」など） |
| 7 | 残り回数 0（`remaining: 0`）・`limit_*` | 5. と同じ表示。2026-11-23の決定で要約・候補ボタンも回数に数えるので、**これらも止める**（ノベル画面は開けるが、新しい取得はしない） |

- 5〜7でも「詳しく知りたい」ボタン自体は出す。ノベル画面は開けて、承認済み要約の読み上げまでは見られる。選択肢と入力欄の代わりに案内を出す。
- `health` は「詳しく知りたい」を押したとき、または自由入力を送る直前に読む（ページを開いただけでは読まない。ai-chat の負荷を増やさない）。

### 4.1 表示・停止の環境変数（2026-12-12）

| 環境変数 | 値 | 既定（未設定） | 効くこと |
|---|---|---|---|
| `NEXT_PUBLIC_SAYO_ENABLED` | `1` だけをオンとみなす | オフ（出さない） | サヨのUI全体（入口・カードの「要約」・要約モーダル・ノベル画面・同意画面） |
| `NEXT_PUBLIC_SAYO_PAUSED` | `1` だけをオンとみなす | オフ（止めない） | LLMを使う操作だけ（§4の5） |

- **ビルド時に埋め込む**（`NEXT_PUBLIC_*`）。Workers の実行時の変数（`wrangler.jsonc` の `vars`）では、ブラウザ向けのコードに届かないため切り替わらない。
- **値は GitHub の Repository variables（`vars.SAYO_ENABLED` など）に置き**、`deploy-cloudflare-workers.yml` のビルドの手順で `NEXT_PUBLIC_SAYO_*` として渡す。秘密の値ではないので secrets にしない。切り替えは「変数を変えて、デプロイのワークフローを実行し直す」。
- **オフならコードごと出さない**：環境変数は `SayoRoot`（`features/sayo/SayoRoot`）の1か所だけで読む。`process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'` をそのファイルに直接書き（定数を別ファイルから import すると、使わない側を消せないことがある）、オンのときだけ `SayoConnectedProvider`（本番のクライアントをつないだ `SayoProvider`）を `next/dynamic` で読み込む。ビルドで定数が置き換わり、使わない枝が消えるので、オフのビルドにはサヨの JavaScript が入らない（2026-12-12、`next build --webpack` で確認：オフはサヨの JS なし、オンは別チャンクに分かれる。SSR の HTML にページ本体はそのまま出る）。ただし CSS は、ほかの部品と同じく `_app-component-styles.scss` で全ページ共通の CSS に入るので、オフでも配信される（G6 で扱う）。
- 両方オンのときは停止が優先（表示したまま会話だけ止める）。表示がオフなら停止は意味を持たない。
- 停止は、AI API の月の上限・クレジット切れなど ai-chat から見えない上限に届いたときに使う。デプロイの数分を待てない緊急時は、ai-chat 側の `CHAT_ENABLED=false`（`disabled` が返り、§6のとおり止まる）を使う。
- 開発・Storybook では、開発者ツールのシナリオ「停止中」（`resolveSayoPaused`）・ストーリーの引数（`paused`・`enabled`）で表示・停止を切り替える。表示しない見え方は、`SayoProvider` を描かない状態として再現する。

---

## 5. データの流れ（CSR）

```
ブラウザ（features/sayo の hook）
 ├─ GET  /api/chat/health               … ai-chat（同一オリジンの Workers ルート）
 ├─ GET  /api/chat/session              … ai-chat。参加確認（追加が必要、§8）
 ├─ POST /api/chat/articles/{id}/summary … ai-chat（requestId つき。追加が必要、§8）
 ├─ POST /api/chat/articles（仮）       … ai-chat（requestId つき。パス・形は未定。追加が必要、§8）
 └─ POST /api/chat/message              … ai-chat（LLM）
```

- 表示・停止はビルド時の環境変数で決まり、取得しない（§4.1）。2026-12-12までの「WordPress のフラグを Next の API ルート（`/api/sayo-chat-status`）経由で読む」流れはやめた。
- **ai-chat はブラウザから直接**呼ぶ（Cookie が `Path=/api/chat` で同一オリジン前提のため）。
- 応答はすべて `src/libs/api/` で zod 検証してから使う。components から fetch しない（hook → libs）。
- 取得の関数は `SayoClient`（§7.4）にまとめ、Context で渡す。Storybook では架空の `SayoClient` に差し替える。

---

## 6. 状態ごとの表示

| 状態 | 表示 |
|---|---|
| 読み込み中（要約・候補ボタン） | 吹き出しに3つの点（一瞬） |
| 読み込み中（LLM） | ノベル画面の文を「（棚の前で、少し考えています……）」、表情 `thinking` |
| `ok` | 返事と作品（棚） |
| `no_match` | サヨの定型文で謝り、別の言い方を促す。表情 `sorry` |
| `too_long` | 送る前に止める（200字・文字数表示） |
| `limit_user` / `limit_global` | 入力を止め、案内を出す（§4）。`limit_global` は受付終了と同じく、LLMを使う操作だけ止める |
| `session_expired` | 参加URLの開き直しを案内し、操作を無効にする（自動の再送はしない） |
| `disabled` | §4 の 6. と同じ。受け取ったら、画面を開き直すまで要約・候補・会話のすべてを止める |
| `error` | 「返事を受け取れませんでした」と「もう一度送る」 |
| `spoiler: true` | 「ネタバレあり」＋「表示する」。ノベル画面の会話だけでなく、自由入力の結果（モーダル・ノベル画面）も同じく伏せる |

失敗はサヨのせりふではなく、システムの表示として出す。

表情：`default`（挨拶・カードなし）／`thinking`（待ち）／`recommend`（作品あり）／`sorry`（`ok` 以外・停止中）／`secret`（ネタバレ）。`thinking` だけ画面で決め、ほかは応答の `expression` を使う。

---

## 7. コンポーネント設計

### 7.1 配置（レイヤー規約に沿って）

| 名前 | レイヤー | 役割 | スタイル |
|---|---|---|---|
| `SayoFaceButton` | `ui-parts` | カード右上の「要約」ボタン（顔＋文言）。`label`・`onClick`・`compact`（顔のみ） | Tailwind |
| `SayoBubble` | `ui-parts` | 顔・名前・吹き出し（`variant`: sayo / user） | Tailwind |
| `SayoChoice` | `ui-parts` | ノベル画面の選択肢（▶つき） | Tailwind |
| `SayoDeepButton` | `ui-parts` | 「詳しく知りたい」ボタン（立ち絵の丸・題・補足・▶） | Tailwind |
| `SayoAskBox` | `ui-section` | 入口（顔・問いかけ・候補ボタン・自由入力）。入力は非制御、`onChip`・`onSubmit` を props で受ける | SCSS |
| `SayoSummary` | `ui-section` | 要約の中身（書き出し・要約・こんな方に・気分タグ・注記） | SCSS |
| `SayoSearchResults` | `ui-section` | 探した結果の一覧（最大3件） | SCSS |
| `SayoPausedNotice` | `ui-section` | 停止中・上限の案内（文・再開予定） | SCSS |
| `SayoConsentTerms` | `ui-section` | 利用規約の項目（番号つきの一覧。§3.1） | SCSS |
| `SayoConsentActions` | `ui-section` | 同意画面の下部（チェックボックス・ボタン。印の状態は props） | SCSS |
| `SayoNovelWindow` | `ui-section` | 名前札・ネタバレ印・本文・▼（本文は props。1文字ずつの制御は features） | SCSS |
| `SayoShelf` | `ui-section` | 棚の作品カード列（「レビューを読む」「この作品の話を聞く」） | SCSS |
| `SayoProvider` | `features/sayo/` | フラグ・残り回数・モーダルとノベル画面の開閉を持つ。子孫のボタンから開けるようにする | SCSS |
| `SayoGate` | `features/sayo/` | §4 の 1〜4 を判定し、出すときだけ children を描く | — |
| `SayoCardAction` | `features/sayo/` | カードに渡す「要約」ボタン（`SayoFaceButton` を Provider につなぐ） | — |
| `SayoEntry` | `features/sayo/` | `SayoAskBox` を Provider につなぐ | — |
| `SayoSummaryModal` | `features/sayo/` | モーダル（要約／探した結果の切替、前後の作品、フォーカス管理） | SCSS |
| `SayoNovelStage` | `features/sayo/` | ノベル画面（立ち絵・表情・1文字ずつ・選択肢・入力・履歴） | SCSS |
| `SayoConsentModal` | `features/sayo/` | はじめて使う人への同意画面（`<details>` のパターン。§3.1） | SCSS |
| `SayoConsentDialog` | `features/sayo/` | はじめて使う人への同意画面（`<dialog>` のパターン。§3.1） | SCSS |
| `useSayoConsent` | `features/sayo/` | 同意済みかを `localStorage` から読む（`src/libs/sayoConsent.ts`） | — |
| `useSayoSummary` / `useSayoSearch` / `useSayoTalk` / `useTypewriter` | `features/sayo/` | 取得・会話・1文字ずつの表示 | — |
| `sayoChat.ts` | `src/libs/api/` | ai-chat の呼び出しと zod 検証 | — |
| `sayo.ts` | `src/types/` | `SayoStatus`・`SayoSummary`・`SayoArticle`・`SayoExpression` など | — |

- 1ディレクトリ1コンポーネント。全ディレクトリに `index.ts`、ルート要素に `data-component`。
- 文言は各コンポーネントの `i18n.ts`（ja / en。`/en` では出さないが、規約どおり両キーを置く）。

### 7.2 既存カードの変更（スロット）

`HomeCard`（`ui-home`）・`PostCardImgTop` / `PostCardImgLeft`（`ui-section`）はロジックを持てず、ルートが `<Link>` のため中に `<button>` を入れられない。次のように変える。

- ルートを `<div>`（相対配置）にし、その中に従来の `<Link>` と、新しい `action?: ReactNode` スロットを**兄弟として**置く。
- スロットは画像の右上（HomeCard は左上がスコア・右下がVODのため右上）に重ねる。`action` が無ければ従来と同じ見た目。
- `data-component` はルートの `<div>` に移す。
- `HomeTemplate` / `ListTemplate` は、`SayoGate` の内側で `action={<SayoCardAction postId={…} />}` を渡す。

### 7.3 色とトークン

モックの暖色（紙・木目・琥珀）とノベル画面の色を `globals.css` に追加し、`Typography.tsx` を同期する。案（名前は実装時に確定）：

| トークン | 値 | 用途 |
|---|---|---|
| `--color-sayo-paper` | `#fffaf2` | モーダルの地 |
| `--color-sayo-amber` | `#c8862e` | 名前札・ラベル・選択肢の▶ |
| `--color-sayo-amber-soft` | `#f3dfc1` | 吹き出し・タグ |
| `--color-sayo-wood` | `#5b3a24` | ボタン・タグの文字 |
| `--color-sayo-text` / `--color-sayo-sub` / `--color-sayo-line` | `#2f2219` / `#7a6656` / `#e3d4bf` | 文字・補足・罫線 |
| `--color-sayo-stage` | `#0d0907` | ノベル画面の地 |
| `--color-sayo-window-rgb` | `18, 12, 30` | ウィンドウ（透明度は `rgba()`） |
| `--color-sayo-spoiler` | `#fb7185` | ネタバレ印 |

ブレークポイントは Tailwind の `lg:`（768px）を使い、SCSS に値を直書きしない。

### 7.4 SayoClient（取得関数のまとめ）

```ts
type SayoClient = {
  getHealth: () => Promise<{ enabled: boolean }>;                 // GET /api/chat/health
  getSession: () => Promise<SayoSession>;                         // GET /api/chat/session
  getSummary: (articleId: number) => Promise<SayoSummary>;        // POST /api/chat/articles/{id}/summary
  searchByMood: (q: SayoMoodChip, category?: string) => Promise<SayoSearchResult>; // POST（パスは未定）
  searchFree: (query: string) => Promise<SayoSearchResult>;       // POST /api/chat/message（すべての記事から探す）
  sendMessage: (req: { message: string; articleId?: number }) => Promise<SayoMessageResult>;
};
```

本番は `src/libs/api/sayoChat.ts` の実装、Storybook は `features/sayo/mocks/` の架空実装（`card-mock.js` と同じ架空の6作品）を `SayoProvider` に渡す。

本番の実装の決まり（2026-12-12、G4）：

- 要約・候補の `requestId` はクライアントの中で発行する。検証できる応答が届いたら捨て、届かなかったとき（通信失敗・壊れた応答）だけ残し、利用者が同じ操作をやり直したときに再利用する。自動の再送はしない。
- `getSummary`・`searchByMood`・`searchFree` の失敗は、`status` を持つ `SayoChatError`（`src/libs/sayoChatError.ts`）を投げる。`sendMessage` は失敗も `status` で返す。
- `error`・`disabled`・`session_expired`・`invalid_avatar` の応答の `remaining` は使わない。ai-chat は、実際の残りと関係なく `0` を返すことがあるため。
- 記事と画像のURLは `https://katsumascore.blog` のものだけを使い、パスに直す。
- `searchFree` はカテゴリを受け取らない（すべての記事から探す）。結果は `/message` の `spoiler` を引き継ぐ。

### 7.5 画像

立ち絵は ai-chat の `GET /api/chat/assets/sayo/{表情}.webp` を使う（正式な立ち絵は受領待ち。現在は「仮」1枚）。Storybook では `public/images/sayo/` に置いた仮画像を使う。`next/image` で読む。

---

## 8. ai-chat 側に必要な追加

公開JSONの変更は ai-chat の規約どおり Schema を先に更新する。

| # | 内容 | 使う場面 | 優先 |
|---|---|---|---|
| 1 | `POST /api/chat/articles/{id}/summary`（承認済み要約と記事カード） | 要約モーダル・ノベル画面の最初 | 必須 |
| 2 | 気分タグ・カテゴリで記事を返すAPI（元は `facets.json` の `moodTags`） | 候補ボタン | 必須 |
| 3 | `MessageRequest` に `articleId` | ノベル画面（作品）で作品を確実に指定 | 必須 |
| 4 | `/message` のカテゴリ絞り込み | リストの自由入力 | 任意（無い間、リストの自由入力はすべての記事から探し、画面にもそう書く） |
| 5 | `GET /api/chat/session`（参加確認） | 入口の表示 | 必須 |

1・2・5 は、ai-chat の `main` にまだ実装もスキーマも無い（2026-12-12確認）。フロントは次のとおり仮定している。ai-chat のスキーマが決まったら `src/libs/api/sayoChat.ts`・`sayoChat.schema.ts` を合わせる（形が違えば `error` の表示になる）。

| # | 仮定 |
|---|---|
| 1 | 送信 `{ requestId }`。成功応答 `{ article: ArticleCard, summarySafe, recommendFor, moodTags, remaining }` |
| 2 | `POST /api/chat/articles`。送信 `{ requestId, mood: 候補ボタンの文言, category? }`。応答は `/message` と同じ形（0件は `no_match`） |
| 1・2の失敗 | `/message` と同じ形（`status` つき） |

---

## 9. Storybook での実装（最初の段階）

ページへ組み込む前に、Storybook で見た目と状態を作り切る。順番：

1. トークン追加（`globals.css`・`Typography.tsx`）と仮画像（`public/images/sayo/`）
2. `ui-parts`（`SayoFaceButton`・`SayoBubble`・`SayoChoice`・`SayoDeepButton`）
3. `ui-section`（`SayoAskBox`・`SayoSummary`・`SayoSearchResults`・`SayoPausedNotice`・`SayoNovelWindow`・`SayoShelf`）
4. `features/sayo`（架空の `SayoClient` を渡して、`SayoSummaryModal`・`SayoNovelStage` を通しで動かす）
5. カードのスロット（`HomeCard`・`PostCardImgTop`・`PostCardImgLeft`）と、`HomeTemplate` / `ListTemplate` の Story に組み込んだ見え方

Story に必ず含めるもの（AGENTS.md の Storybook 原則）：

| 種類 | 例 |
|---|---|
| 通常 | Default |
| 異常系（Chaos） | LongTitle（長い作品名・長い案内文）、NoImage、MixedData（タグ0個・3個、VODなし）、Dense（10件以上）、Extreme（20件以上・300字の要約） |
| 状態 | Loading、NoMatch、Paused（案内文あり／なし・再開予定あり）、LimitReached、Spoiler（伏せた状態・表示後）、Error |
| 幅 | SP（390px）／PC |

この段階では本番の API は呼ばない。ページ（`pages/`）にも組み込まない。

### 9.1 進み具合（2026-11-14）

| 手順 | 状態 | Storybook |
|---|---|---|
| 1. トークン・仮画像 | 済 | `Styles/Typography`（Sayo の色） |
| 2. ui-parts | 済 | `UI-Parts/Sayo/*` |
| 3. ui-section | 済 | `UI-Section/Sayo/*` |
| 4. features/sayo | 済（架空の `SayoClient`） | `Features/Sayo/*`。`SayoProvider` の Story で TOP／リストを通しで操作できる |
| 5. カードのスロット | 済（`HomeCard`・`PostCardImgTop`・`PostCardImgLeft` に `action`） | 各カードの `WithAction` |
| 5. テンプレートへの組み込み | 未 | — |

残りのTodoは [`sayo_chat_todo.md`](sayo_chat_todo.md)（2026-11-23）。以下は2026-11-14時点の残り：`HomeTemplate` / `ListTemplate` への組み込み、`src/libs/api/sayoChat.ts`（本番の `SayoClient`）、~~`/api/sayo-chat-status` の API ルート~~（2026-12-12に廃止。§4.1）、ai-chat 側の API 追加（§8）。

---

## 10. 未決事項

| # | 内容 |
|---|---|
| 1 | ~~限定公開の間、LLMを使わない部分を合言葉なしで見せてよいか~~ → **2026-11-23決定**：見せない。入力欄なし、middlewareなし。参加URLの鍵はai-chatの参加専用ページが`POST /session`へ送る。参加していなければボタンは無効（案内文）で通信しない（[Todo](sayo_chat_todo.md)） |
| 2 | 候補ボタンの種類と気分タグの一覧の揃え方 |
| 3 | 入口で自由入力を出すか（候補ボタンだけなら費用ゼロで運用できる） |
| 4 | ノベル画面の会話を、閉じたり再読み込みしたりしたときに残すか（API に履歴取得は無い） |
| 5 | 正式な立ち絵（表情5枚）の受領時期 |
