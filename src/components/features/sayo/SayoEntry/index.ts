import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { SayoEntryProps } from './SayoEntry';

export type { SayoEntryProps } from './SayoEntry';

/** ページ・テンプレートで使う公開入口。表示オフの本番ビルドでは実体を読み込まない */
export const SayoEntry: ComponentType<SayoEntryProps> = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'
  ? dynamic(() => import('./SayoEntry').then((m) => m.SayoEntry), { ssr: false })
  : () => null;
