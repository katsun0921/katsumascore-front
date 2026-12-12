import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { SayoContext } from '@/components/features/sayo/useSayo';
import type { SayoContextValue } from '@/components/features/sayo/useSayo';

/** 本番は表示オンのときだけ、開発は環境変数なしでもモックで確認できるように読み込む */
const ProductionProvider = process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'
  ? dynamic(() => import('@/components/features/sayo/SayoConnectedProvider').then((m) => m.SayoConnectedProvider), { ssr: false })
  : null;

const SayoConnectedProvider = process.env.NODE_ENV === 'development'
  ? dynamic(() => import('@/components/features/sayo/SayoDevelopmentProvider').then((m) => m.SayoDevelopmentProvider), { ssr: false })
  : ProductionProvider;

/** 表示オフの本番では、ページが入口やカードのスロットを用意する必要もない */
export const canLoadSayo = SayoConnectedProvider !== null;

/** ビルドで埋め込む表示・停止の設定。モックを使う開発時は開発者ツールの設定を使う */
const sayoFlags = {
  enabled: process.env.NEXT_PUBLIC_SAYO_ENABLED === '1',
  paused: process.env.NEXT_PUBLIC_SAYO_PAUSED === '1',
};

export type SayoRootProps = {
  /** 候補ボタンの文言を差し替える場合に指定 */
  chips?: string[];
  /** リストページのカテゴリ（TOPは未指定） */
  category?: string;
  /** ページ本体。サヨを出さないときも、そのまま描く */
  children: ReactNode;
};

/** ページ本体を先に描き、遅れて読み込んだサヨの状態を同じコンテキストから渡す */
export const SayoRoot = ({ chips, category, children }: SayoRootProps) => {
  const [value, setValue] = useState<SayoContextValue | null>(null);

  if (!SayoConnectedProvider) return <>{children}</>;
  return (
    <SayoContext.Provider value={value}>
      {children}
      <SayoConnectedProvider chips={chips} category={category} flags={sayoFlags} onContextChange={setValue} />
    </SayoContext.Provider>
  );
};
