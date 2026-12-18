---
paths:
  - src/**
---

# スタイリング

技術の使い分け、余白のトークン、色、ブレークポイント、font-weightの理由、Typographyの同期、SPファーストのDOMは、ルートの `AGENTS.md`「スタイリング」「レイアウト」にある。ここには、書くときに必要な補足だけを置く。

## Tailwind と SCSS の分担

- `padding` / `margin` / `text-align` / `display` / `gap` / `flex` / `grid` など、余白と配置はTailwindで書く。ただし features では、Tailwindの余白・レイアウトのクラスを使わず、SCSSに書く。
- SCSSを使うレイヤー（ui-section・ui-home・features。ui-partsは装飾だけ）では、次をSCSSに書く。
  - タイポグラフィ：`font-family` / `font-size` / `letter-spacing` / `line-height`
  - `color`。値はCSS変数で、透明度が必要なときだけ `rgba(var(--color-xxx-rgb), 0.x)` を使う
  - `transition` / `transform` などのアニメーション
  - `:hover` / `:focus` などのインタラクション
  - gapの調整など、細かいレスポンシブ

## ブレークポイント

値は `globals.css` の `@theme` にある（`--breakpoint-lg: 768px` など）。TSXでは `sm:` / `md:` / `lg:` を使い、SCSSにも `@media (min-width: 1024px)` のような値を書かない。値を1か所で変えれば全体が追従するようにするため。

## font-weight の書き方

| 指定方法 | 400 | 500 | 700 |
|---|---|---|---|
| Tailwind | `font-normal` | `font-medium` | `font-bold` |
| SCSS | `400` / `normal` | `500` / `var(--font-weight-medium)` | `700` / `bold` / `var(--font-weight-bold)` |

`font-semibold` / `font-extrabold` / `font-black` / `font-[600]` / `font-weight: 600` などは、TSXはESLint `katsumascore-ui/no-unsupported-font-weight`、SCSSはstylelint `declaration-property-value-allowed-list` がエラーにする。

## SPファーストDOMの例

```tsx
{/* DOM順はSPの表示順。PCではCSSでサイドを右列へ移す */}
<div className='homeTemplate__body'>              {/* lg: 2カラムのgrid */}
  <section>メインA</section>                     {/* lg: grid-column: 1 */}
  <section className='--sidebar'>サイド1</section> {/* lg: grid-column: 2 */}
</div>
```

`hidden lg:block` と `lg:hidden` で同じ中身をSP用・PC用に2つ置く書き方はしない。
