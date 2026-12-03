import '@/styles/globals.css';
import '@/styles/_app-component-styles.scss';
import type { AppProps } from 'next/app';
import { Inter, Kaisei_Tokumin, Noto_Sans_JP } from 'next/font/google';
import Script from 'next/script';
import { useRouter } from 'next/router';

/*
 * Web フォントは next/font に一本化する（globals.css の Google Fonts @import は表示を止めるため廃止）。
 * 日本語フォントは文字範囲ごとに 100 以上のファイルへ分割されるため、preload すると
 * 使わない範囲まで毎回ダウンロードしてしまう。preload: false にして、表示に必要な範囲だけを取得させる。
 *
 * 太さ（weight）の方針:
 * next/font は太さ1種類ごとに、分割したファイルの数だけ @font-face を全ページ共通の CSS に書き出す。
 * この CSS は表示を止めるため、太さを1種類増やすと日本語フォントでは約120個（約94KB）ずつ表示が遅れる。
 * - Inter / Noto Sans JP は可変フォント（weight を省略）にする。太さ1種類分の定義で 100〜900 のすべての太さを本来の形で表示できる
 * - Kaisei Tokumin は可変フォントが無いため、使っている 400（本文中）と 700（見出し）だけを読み込む
 */
const inter = Inter({
  subsets: ['latin'],
});

const notoSansJP = Noto_Sans_JP({
  subsets: ['latin'],
  preload: false,
});

const kaiseiTokumin = Kaisei_Tokumin({
  subsets: ['latin'],
  weight: ['400', '700'],
  preload: false,
});

/** 本番のみ読み込む GA4 測定 ID（`NEXT_PUBLIC_*` では持たない）。 */
const GA_MEASUREMENT_ID = 'G-NE4K3EM3VB';
/** AdSense のパブリッシャー ID（`adsbygoogle.js` の client）。 */
const ADSENSE_PUBLISHER_ID = 'ca-pub-6583700677059660';
const isProd = process.env.NODE_ENV === 'production';

const App = ({ Component, pageProps }: AppProps) => {
  const { locale } = useRouter();

  return (
    <main>
      {/* globals.css の --font-* トークンが参照する実フォント名を :root に定義する */}
      <style jsx global>{`
        :root {
          --webfont-inter: ${inter.style.fontFamily};
          --webfont-noto-sans-jp: ${notoSansJP.style.fontFamily};
          --webfont-kaisei-tokumin: ${kaiseiTokumin.style.fontFamily};
        }
      `}</style>
      {/*
        GA・AdSense はページの読み込み（load）後に読み込む。
        読み込み中に取得すると、ヒーロー画像（LCP）と回線・メインスレッドを取り合い、LCP と Speed Index を遅らせるため。
      */}
      {isProd && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
            strategy='lazyOnload'
          />
          <Script id='google-analytics' strategy='lazyOnload'>{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
            gtag('set', { language: '${locale ?? 'ja'}' });
          `}</Script>
          <Script
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}`}
            strategy='lazyOnload'
            crossOrigin='anonymous'
          />
        </>
      )}
      <Component {...pageProps} />
    </main>
  );
};

export default App;
