---
paths:
  - src/components/**
  - src/i18n/**
---

# i18n の実装

方針（フェーズ1：コンポーネント単位で運用し、共通化は重複を観測してから）は、ルートの `AGENTS.md`「i18n」にある。ここには書き方を置く。

## 置き場所

- コンポーネントの文言：そのコンポーネントのディレクトリの `i18n.ts`。
- ページ（`src/pages/`）の `<title>` や見出し：`src/i18n/<page>PageMessages.ts`（例：`topPageMessages.ts`）。pages にはコンポーネントのディレクトリが無いため。
- `src/i18n/t.ts` が取り出し関数 `t`、`src/i18n/provider.tsx` が `I18nProvider` と `useLocale()` を持つ。

## i18n.ts の書き方

```ts
export const messages = {
  cta: {
    watch: { ja: '動画配信を探す', en: 'Find Streaming' },
  },
} as const;
```

- `as const` を付ける。キーのパスが型で補完・検査されるため。
- すべての末端に `ja` と `en` を両方書く。
- キーは意味ではなく、UIの構造で付ける（`logo.alt`、`cta.watch`）。

## 使い方

```tsx
import { useLocale } from '@/i18n/provider';
import { t } from '@/i18n/t';
import { messages } from './i18n';

const locale = useLocale();
const label = t(messages, ['cta', 'watch'], locale);
```

キーが見つからないと、`t` が `console.warn('[i18n] Missing key: ...')` を出す。

## ハードコードの検出

ESLint `katsumascore-ui/no-hardcoded-i18n` が、日本語・英語の文言の直書きを警告する（今は `warn`。将来 `error` にする予定）。`i18n*.ts` は対象外。どうしても直書きが必要な行は、理由を添えて個別に外す。

```ts
// eslint-disable-next-line katsumascore-ui/no-hardcoded-i18n -- ブランド名で翻訳しない
const label = 'KatsumaScore';
```

## Storybookでの確認

全Storyに `I18nProvider` が適用されている。ツールバーの地球儀アイコンで言語を切り替えられる。言語を固定するStoryは `globals: { locale: 'en' }` を指定する。
