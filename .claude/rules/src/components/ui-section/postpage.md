---
paths:
  - src/components/ui-section/PostPage/**
---

# ui-section/PostPage/

記事ページを、意味のまとまり（セクション）ごとに分けたコンポーネントを置く（`PostHero`・`PostContent`・`PostGoodPoint` など）。

- 見た目ではなく、ページの中での役割で分ける。WordPressのテンプレートやACFの構造に合わせて分けない。CMSを変えてもUIを作り直さずに済むようにするため。
- 各セクションは、propsでデータを受け取って表示するだけにする。API通信・データの整形・グローバルな状態は持たない（整形は `src/libs` の正規化で行う）。
- セクション同士で依存しない。並び順や組み合わせは、ページ側（templates）が決める。
- 名前は `Post` ＋役割（`PostHero`）。ディレクトリには `PostHero.tsx`・`PostHero.scss`・`PostHero.stories.tsx`・`index.ts`（名前付きexport）を置く。
- Storyでは、通常のデータに加えて、欠損や長すぎる値など崩れやすい入力を載せる。
- ページの意味を持たない単なる部品なら、ここではなく ui-parts に置く。
