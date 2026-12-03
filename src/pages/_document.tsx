import { Html, Head, Main, NextScript } from "next/document";

/**
 * 日本語フォント（本文 Noto Sans JP・見出し Kaisei Tokumin）の Google Fonts CSS。
 * 太さは使っているものだけ（Noto Sans JP は可変フォントで全太さ、Kaisei Tokumin は 400 / 700）。
 */
const JA_FONTS_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Kaisei+Tokumin:wght@400;700&family=Noto+Sans+JP:wght@100..900&display=swap';

/**
 * スクリプトで追加した stylesheet は表示を止めない（HTML に直接書いた link は CSS の取得完了まで描画を待つ）。
 * フォントの CSS は文字範囲ごとの @font-face が数百件あり大きいため、先に本文を描画させてから読み込む。
 */
const LOAD_JA_FONTS_SCRIPT = `(function(){var l=document.createElement('link');l.rel='stylesheet';l.href=${JSON.stringify(JA_FONTS_CSS_URL)};document.head.appendChild(l);})();`;

const Document = () => {
  return (
    <Html lang='ja'>
      <Head>
        <link rel='icon' type='image/x-icon' href='/favicon.ico' />
        <link rel='icon' type='image/png' sizes='16x16' href='/favicon-16x16.png' />
        <link rel='icon' type='image/png' sizes='32x32' href='/favicon-32x32.png' />
        <link rel='apple-touch-icon' sizes='180x180' href='/apple-touch-icon.png' />
        <link rel='preconnect' href='https://fonts.googleapis.com' />
        <link rel='preconnect' href='https://fonts.gstatic.com' crossOrigin='anonymous' />
        <script dangerouslySetInnerHTML={{ __html: LOAD_JA_FONTS_SCRIPT }} />
        <noscript>
          <link rel='stylesheet' href={JA_FONTS_CSS_URL} />
        </noscript>
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
};

export default Document;
