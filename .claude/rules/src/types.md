---
paths:
  - src/types/**
---

# src/types/

## WordPressの型

- `WPPost` / `WPCategory` / `WPTag` / `WPPage` は、`openapi/wp.yaml` から `npm run wp:gen-types` で生成した `src/libs/api/wordpress/generated/wp-schema.d.ts` を、`src/types/wordpress.ts` で名前を付けて再exportしている。生成ファイルを手で直さない。REST APIの形が変わったら、`openapi/wp.yaml` を直してから生成し直す。
- 実行時の検証は zod の `WPPostSchema`（`src/libs/api/wordpress/schema.ts`）で行い、検証後の型は `ParsedWPPost`。未設定値の扱いは、ルートの `AGENTS.md`「データとWordPress」を見る。
- UIは、`mapWPPostToPost` で正規化した `Post` だけを扱う。`originalTitle` はStoryなどで手組みしたデータ用で、WordPressからの正規化では付けない。

## ACFで注意すること

- `review_score` は小数点第1位まで保持する1.0〜5.0の数値。範囲外の値は正規化で捨てる。
- `actors_filed` は、ACFのフィールド名のつづり誤りをそのまま使っている。WordPress側の名前に合わせるため、直さない。
