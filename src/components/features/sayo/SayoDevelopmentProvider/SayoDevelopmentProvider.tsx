import { useMemo } from 'react';
import type { SayoConnectedProviderProps } from '@/components/features/sayo/SayoConnectedProvider';
import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import { resolveSayoFlags, useSayoClient } from '@/components/features/sayo/useSayoClient';
import { sayoChatClient } from '@/libs/api/sayoChat';

/** 開発者ツールで選んだクライアントと表示設定を、ページの再読み込み時に反映する */
export const SayoDevelopmentProvider = ({ chips, category, flags, onContextChange }: SayoConnectedProviderProps) => {
  const client = useSayoClient(sayoChatClient);
  const { enabled, paused } = useMemo(() => resolveSayoFlags(flags), [flags]);
  if (!enabled) return null;
  return <SayoProvider client={client} chips={chips} category={category} paused={paused} onContextChange={onContextChange} />;
};
