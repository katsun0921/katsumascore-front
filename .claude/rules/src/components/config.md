---
paths:
  - src/components/**
---

# config ファイル

UIで使うデータ（そのコンポーネント固有の見出し・文章・表示項目など）を、ロジックから分けて宣言的に置く。Storybookと実装で同じデータを使えるようにするため。i18n との使い分けは [`i18n.md`](i18n.md) を見る。

## 置き場所と名前

- そのコンポーネント専用のデータは、コンポーネントのディレクトリに `ComponentName.config.ts` として置く（例：`ui-section/StreamingVod/StreamingVod.config.ts`）。
- UIに依存しない、プロジェクト共通のデータは `src/config/` に、ドメイン名で `<domain>.config.ts` として置く（例：`vod.config.ts`、`revalidate.config.ts`）。
- `config.ts`・`data.ts`・`constants.ts` のような、持ち主や意味が分からない名前にしない。

## 書き方

- 型は同じファイルに置き、データに型を付ける（例：`Record<StreamingVodLocale, StreamingVodMessages>`）。
- WordPressやAPIのデータ構造をそのままUIに渡さない。変換が必要なら、型付きの変換関数を書いてUI用の形にする。
