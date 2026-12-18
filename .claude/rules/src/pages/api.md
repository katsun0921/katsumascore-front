---
paths:
  - src/pages/api/**
---

# src/pages/api/

Next.jsのAPIルート。Cloudflare Workers（OpenNext）上で動く。エンドポイントの一覧は書かない。各ファイルのJSDocと `docs/FEATURE_LIST.md` を見る。

- 新しいエンドポイントを追加・削除したら、`docs/FEATURE_LIST.md` の「APIエンドポイント」を同じコミットで更新する。
- 秘密値が必要なものは環境変数で受け取り、未設定なら処理せずにエラーを返す（`revalidate.ts` は `REVALIDATE_SECRET` が無ければ503を返す）。秘密値の比較を省いたまま動いてしまわないようにするため。
- Cloudflareのbindings（`wrangler.jsonc`）を使う処理は `npm run dev` では動かない。`npm run preview`（OpenNextでビルドしてwranglerで起動）で確かめる。
