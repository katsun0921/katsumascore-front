import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { SayoGateProps } from './SayoGate';

export type { SayoGateProps } from './SayoGate';

/** ページ・テンプレートで使う公開入口。表示オフの本番ビルドでは実体を読み込まない */
export const SayoGate: ComponentType<SayoGateProps> = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'
  ? dynamic(() => import('./SayoGate').then((m) => m.SayoGate), { ssr: false })
  : () => null;
