import { SayoProvider } from '@/components/features/sayo/SayoProvider';
import type { SayoContextValue } from '@/components/features/sayo/useSayo';
import type { SayoFlags } from '@/components/features/sayo/useSayoClient';
import { sayoChatClient } from '@/libs/api/sayoChat';

export type SayoConnectedProviderProps = {
  /** 候補ボタンの文言を差し替える場合に指定 */
  chips?: string[];
  /** リストページのカテゴリ（TOPは未指定） */
  category?: string;
  /** ビルド時に埋め込んだ表示・停止の設定 */
  flags: SayoFlags;
  /** ページ本体で共有するサヨの状態を SayoRoot に渡す */
  onContextChange: (value: SayoContextValue | null) => void;
};

/** サヨの処理とモーダルを、ページ本体と独立してクライアント側で起動する */
export const SayoConnectedProvider = ({ chips, category, flags, onContextChange }: SayoConnectedProviderProps) => {
  if (!flags.enabled) return null;
  return <SayoProvider client={sayoChatClient} chips={chips} category={category} paused={flags.paused} onContextChange={onContextChange} />;
};
