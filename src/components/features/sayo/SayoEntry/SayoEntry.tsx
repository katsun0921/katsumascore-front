import { SayoAskBox } from '@/components/ui-section/SayoAskBox';
import { SayoPausedNotice } from '@/components/ui-section/SayoPausedNotice';
import { blocksCountedActions, useSayoOptional } from '@/components/features/sayo/useSayo';

export type SayoEntryProps = {
  className?: string;
};

/**
 * 「何を観ようか迷ったら」の入口。候補ボタンは、参加していれば使え、
 * LLMを使う自由入力は止めている間（停止・上限・受付終了・未参加）は出さずに案内を出す。
 * 参加していない間・停止中（disabled）・残り0回では候補ボタンも無効にする。
 */
export const SayoEntry = ({ className }: SayoEntryProps) => {
  const sayo = useSayoOptional();
  if (!sayo?.visible) return null;
  const { chips, category, block, openSearch } = sayo;
  const notice = block ? (
    <SayoPausedNotice
      reason={block}
      tone='dark'
    />
  ) : undefined;
  return (
    <SayoAskBox
      className={className}
      chips={chips}
      category={category}
      inputId={category ? `sayo-ask-${category}` : 'sayo-ask'}
      onChip={(label) => openSearch(label, 'chip', document.activeElement as HTMLElement | null)}
      disabled={blocksCountedActions(block)}
      onSubmit={block ? undefined : (text) => openSearch(text, 'free', document.activeElement as HTMLElement | null)}
      notice={notice}
    />
  );
};
