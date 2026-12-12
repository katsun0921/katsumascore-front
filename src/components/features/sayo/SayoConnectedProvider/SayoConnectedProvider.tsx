import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import { resolveSayoPaused, useSayoClient } from '@/components/features/sayo/useSayoClient';
import { sayoChatClient } from '@/libs/api/sayoChat';

export type SayoConnectedProviderProps = {
  /** 候補ボタンの文言 */
  chips: string[];
  /** リストページのカテゴリ（TOPは未指定） */
  category?: string;
  /** 停止の環境変数（NEXT_PUBLIC_SAYO_PAUSED）の値。SayoRoot が渡す */
  paused: boolean;
  children: ReactNode;
};

/**
 * 本番の SayoClient（開発サーバーでは開発者ツールの設定）をつないだ SayoProvider。
 * SayoRoot が、表示の環境変数がオンのときだけ next/dynamic で読み込む（オフのビルドには入らない）。ページから直接 import しない。
 */
export const SayoConnectedProvider = ({ chips, category, paused, children }: SayoConnectedProviderProps) => {
  const client = useSayoClient(sayoChatClient);
  // 開発者ツールの設定は再読み込みで反映する（useSayoClient と同じ）
  const effectivePaused = useMemo(() => resolveSayoPaused(paused), [paused]);
  return (
    <SayoProvider client={client} chips={chips} category={category} paused={effectivePaused}>
      {children}
    </SayoProvider>
  );
};
