import '@/styles/globals.css';
import '@/styles/_app-component-styles.scss';
import type { AppProps } from 'next/app';
import { Inter, Kaisei_Tokumin, Noto_Sans_JP, Rampart_One, Yusei_Magic } from 'next/font/google';
import Script from 'next/script';
import { useRouter } from 'next/router';

/*
 * Web フォントは next/font に一本化する（globals.css の Google Fonts @import は表示を止めるため廃止）。
 * 太さは旧 @import と同じ指定にそろえ、見た目を変えない。
 * 日本語フォントは文字範囲ごとに 100 以上のファイルへ分割されるため、preload すると
 * 使わない範囲まで毎回ダウンロードしてしまう。preload: false にして、表示に必要な範囲だけを取得させる。
 */
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
});

const notoSansJP = Noto_Sans_JP({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  preload: false,
});

const kaiseiTokumin = Kaisei_Tokumin({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  preload: false,
});

/** 記事ページの装飾用（--font-accent-strong）。使う要素があるときだけダウンロードされる */
const rampartOne = Rampart_One({
  subsets: ['latin'],
  weight: '400',
  preload: false,
});

/** 記事ページの装飾用（--font-accent-soft）。使う要素があるときだけダウンロードされる */
const yuseiMagic = Yusei_Magic({
  subsets: ['latin'],
  weight: '400',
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
          --webfont-rampart-one: ${rampartOne.style.fontFamily};
          --webfont-yusei-magic: ${yuseiMagic.style.fontFamily};
        }
      `}</style>
      {isProd && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
            strategy='afterInteractive'
          />
          <Script id='google-analytics' strategy='afterInteractive'>{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
            gtag('set', { language: '${locale ?? 'ja'}' });
          `}</Script>
          <Script
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}`}
            strategy='afterInteractive'
            crossOrigin='anonymous'
          />
        </>
      )}
      <Component {...pageProps} />
    </main>
  );
};

export default App;
