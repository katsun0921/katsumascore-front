import { useMemo } from 'react';
import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import type { SayoContextValue } from '@/components/features/sayo/useSayo';
import { resolveSayoFlags, useSayoClient } from '@/components/features/sayo/useSayoClient';
import type { SayoFlags } from '@/components/features/sayo/useSayoClient';
import { sayoChatClient } from '@/libs/api/sayoChat';

export type SayoConnectedProviderProps = {
  /** 候補ボタンの文言 */
  chips: string[];
  /** リストページのカテゴリ（TOPは未指定） */
  category?: string;
  /** ビルド時に埋め込んだ表示・停止の設定 */
  flags: SayoFlags;
  /** ページ本体で共有するサヨの状態を SayoRoot に渡す */
  onContextChange: (value: SayoContextValue | null) => void;
};

/** サヨの処理とモーダルを、ページ本体と独立してクライアント側で起動する */
export const SayoConnectedProvider = ({ chips, category, flags, onContextChange }: SayoConnectedProviderProps) => {
  const client = useSayoClient(sayoChatClient);
  // 開発者ツールの設定は再読み込みで反映する（useSayoClient と同じ）
  const { enabled, paused } = useMemo(() => resolveSayoFlags(flags), [flags]);
  if (!enabled) return null;
  return <SayoProvider client={client} chips={chips} category={category} paused={paused} onContextChange={onContextChange} />;
};
