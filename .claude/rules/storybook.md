---
paths:
  - .storybook/**
---

# .storybook/

StorybookはUIの仕様書として扱う。必ず載せるStory（LongTitle・NoImage・MixedData・Dense・Extreme）は、ルートの `AGENTS.md`「Storybook」にある。公開先は GitHub Pages（https://katsun0921.github.io/katsumascore-front/ ）。

## 設定で知っておくこと

- `preview.ts` は `@/styles/globals.css` を読み込み、全Storyを `I18nProvider` で包む。Tailwindのクラスと、グローバルのCSS変数・言語切り替えがStoryでも効くのはこのため。SCSSは各コンポーネントのTSXからimportする。
- `main.ts` は `next/image`・`next/link`・`next/router` を `.storybook/mocks/` に差し替えている。Next.jsのランタイムが無いStorybookでも、これらを使うコンポーネントを表示するため。新しく Next.js の機能に依存するコンポーネントを作り、Storybookで動かないときは、ここにモックを足す。
- Storyの対象は `src/components/**` と `src/ui-proposals/**`。

## スタイルを調整するとき

- スタイルの移行・調整の前に、ルートの `DESIGN.md` を読む。
- SCSSは `src/styles` などにまとめず、対応するTSXと同じディレクトリに `Component.tsx` / `Component.scss` の組で置く。

## WordPressとの関係

UIの都合で、WordPressのDB構造・ACFフィールド・REST APIのレスポンスを変えない。WordPressは「データの定義」、Storybookは「UIの定義」として分け、データの差はフロント側の正規化で吸収する。
