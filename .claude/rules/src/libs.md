---
paths:
  - src/libs/**
---

# src/libs/

WordPressのAPIクライアント、データの正規化、ページ用のデータ読み込み、クライアント側のカスタムhookなどを置く。ファイルや関数の一覧は書かない。各ファイルのJSDocを見る。

## 説明コメント

ルートの `AGENTS.md`「コード内ドキュメント（コメント・JSDoc）」に従う。このディレクトリでは特に、`export` する関数、クラスのメソッド、他から参照されるローカル関数の直前に、日本語のJSDocを書く。ページやコンポーネントから呼ばれ、戻り値の `null` や空配列の意味を呼び出し側が知る必要があるため。型・定数だけのファイルは対象外。

## WordPress APIクライアント

- `src/libs/api/wordpress/client.ts` が、`WP_API_URL` からOpenAPIのクライアントを作る。`WP_API_URL` が無効なら `null` になるので、呼び出し側はその場合を扱う。
- リクエストには `_embed` と `acf_format=standard` を既定で付ける（ACFとアイキャッチ画像を一度に取るため）。
- 記事の言語はACF `lang` を正とし、一覧は正規化のあとの `m.lang` で絞り込む。詳しくはルートの `AGENTS.md`「データとWordPress」を見る。
- VODサービスの定義の正は `src/config/vod.config.ts`。`src/libs/vod.ts` は後方互換のための再exportと、そこから作る対応表だけを持つ。
