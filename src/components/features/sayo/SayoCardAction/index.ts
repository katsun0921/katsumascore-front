import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { SayoCardActionProps } from './SayoCardAction';

export type { SayoCardActionProps } from './SayoCardAction';

/** ページ・テンプレートで使う公開入口。表示オフの本番ビルドでは実体を読み込まない */
export const SayoCardAction: ComponentType<SayoCardActionProps> = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'
  ? dynamic(() => import('./SayoCardAction').then((m) => m.SayoCardAction), { ssr: false })
  : () => null;
