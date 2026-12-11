import { Rampart_One, Yusei_Magic } from 'next/font/google';

const rampartOne = Rampart_One({
  weight: '400',
  preload: false,
  variable: '--font-accent-strong',
  fallback: ['sans-serif'],
});

const yuseiMagic = Yusei_Magic({
  weight: '400',
  preload: false,
  variable: '--font-accent-soft',
  fallback: ['sans-serif'],
});

// 記事の各表示領域へ渡し、装飾書体のCSSを記事ルートから読み込む。
export const postAccentFontClassName = `${rampartOne.variable} ${yuseiMagic.variable}`;
