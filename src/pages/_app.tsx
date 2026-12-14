import '@/styles/globals.css';
import '@/styles/_app-component-styles.scss';
import type { AppProps } from 'next/app';
import dynamic from 'next/dynamic';
import { Inter } from 'next/font/google';
import Script from 'next/script';
import { useRouter } from 'next/router';

/*
 * Web フォントの読み込み方針:
 * - Inter（英字・UI）は next/font で自己ホストする。@font-face が数件で軽いため、全ページ共通の CSS に入れてよい。
 * - Noto Sans JP（本文）と Kaisei Tokumin（見出し）は next/font を使わない。日本語フォントは文字範囲ごとに
 *   100 以上のファイルへ分割され、next/font はその @font-face をすべて表示を止める共通 CSS に書き出す
 *   （2書体で 370 件・gzip 後約 94KB。共通 CSS の約8割）。
 *   代わりに pages/_document.tsx が Google Fonts の CSS を表示を止めない形で読み込む。
 *   読み込みまでは globals.css の寸法合わせ済みフォールバック書体で表示する。
 */
const inter = Inter({
  subsets: ['latin'],
});

/** 本番のみ読み込む GA4 測定 ID（`NEXT_PUBLIC_*` では持たない）。 */
const GA_MEASUREMENT_ID = 'G-NE4K3EM3VB';
/** AdSense のパブリッシャー ID（`adsbygoogle.js` の client）。 */
const ADSENSE_PUBLISHER_ID = 'ca-pub-6583700677059660';
const isProd = process.env.NODE_ENV === 'production';

/**
 * 開発者ツール（ローカル確認用。UI確認のmock／API疎通確認の切り替え）。開発サーバーのときだけ読み込み、本番ビルドには含めない。
 * 描画はクライアントのみ（保存した設定は localStorage にあるため）
 */
const DevToolsBox = process.env.NODE_ENV === 'development'
  ? dynamic(() => import('@/components/features/devtools/DevToolsBox').then((m) => m.DevToolsBox), { ssr: false })
  : null;

const App = ({ Component, pageProps }: AppProps) => {
  const { locale } = useRouter();

  return (
    <main>
      {/* globals.css の --font-en-base が参照する Inter の実フォント名を :root に定義する */}
      <style jsx global>{`
        :root {
          --webfont-inter: ${inter.style.fontFamily};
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
      {DevToolsBox && <DevToolsBox />}
    </main>
  );
};

export default App;
