---
paths:
  - src/components/**
---

# src/components/

レイヤーの一覧と配置の判断はルートの `AGENTS.md`「コンポーネントの配置」にある。ここには、その補足と、コンポーネントを書くときの決まりだけを書く。

## レイヤーの補足

- ui-parts と ui-section は、表示のための読み取り専用のhooks（`useLocale()` など）だけ使ってよい。state、propsを書き換える処理、副作用は持たない。持つなら features に置く。
- ui-home は ui-section と同じ責務で、使う場所をHomeページに限ったもの。ダーク背景・固定サイズ・横スクロールなど、Home固有のデザインをここに閉じ込める。他のページでも使うようになったら ui-section へ移す。
- features は state と整形の処理を持ってよい。ただしコンポーネントの中で `fetch` しない（ESLint `no-fetch-in-component`）。データは pages の `getStaticProps` で取得するか、`src/libs` のカスタムhook（例：`useCategoryPagedPosts`）から `src/pages/api` を呼んで取得する。
- features の `types` / `utils` は、同じディレクトリの中だけで使うならローカルに置いてよい。ディレクトリの外から参照するなら、型は `src/types/`、関数は `src/libs/` へ移す。
- `ui-section/ProductBlock` は、WordPressのACF＋Gutenbergブロックとして挿入されるコンポーネントの表示確認用。本体はテーマ側のPHPで、Next.jsからはimportされないが、削除しない。

## data-component 属性

返すJSXのルート要素に `data-component="ComponentName"` を付ける。ブラウザのDevToolsで、問題の箇所がどのコンポーネントかをすぐ特定できるようにするため。

- 値はexportしている関数名（PascalCase）。ディレクトリ名ではない。
- デバッグ専用なので、CSSのセレクタに使わない（スタイルはclassNameで当てる）。
- ルートがFragment（`<>...</>`）で、DOM構造を変えずに付けられないときは付けない。

## index.ts

コンポーネントのディレクトリには必ず `index.ts` を置き、importはディレクトリ単位で行う（`@/components/ui-layout/Header`。`.../Header/Header` とは書かない）。中のファイル構成を変えても、import側を直さずに済むようにするため。

- `index.ts` は名前付きでexportする（`export { Header } from './Header';`）。default exportは使わない。
- ディレクトリの外から使う型・hooks・utilsも、`index.ts` からexportする。
