import { useLocale } from '@/i18n/provider';
import { t } from '@/i18n/t';
import { messages } from './i18n';

export type SayoPausedNoticeProps = {
  /** paused：停止の環境変数（NEXT_PUBLIC_SAYO_PAUSED）／limit：回数の上限／closed：ai-chat が受付終了（health・limit_global）／stopped：ai-chat が要約・候補も含めて停止中（disabled）／notJoined：参加していない（理由は区別しない） */
  reason: 'paused' | 'limit' | 'closed' | 'stopped' | 'notJoined';
  /** 明るい背景（モーダル）か、暗い背景（入口・ノベル画面）か */
  tone?: 'light' | 'dark';
  className?: string;
};

/** 画面と会話履歴に共通する停止・上限の案内文 */
export const sayoPausedNoticeText = (reason: SayoPausedNoticeProps['reason'], locale: ReturnType<typeof useLocale>) =>
  t(messages, ['default', reason], locale);

/** LLMを使う会話を止めているときの案内。サヨのせりふではなく、システムの表示として出す。文はすべて既定文（案内文・再開予定は設定しない） */
export const SayoPausedNotice = ({ reason, tone = 'light', className }: SayoPausedNoticeProps) => {
  const locale = useLocale();
  return (
    <div data-component='SayoPausedNotice' role='status' className={['sayoPausedNotice', `sayoPausedNotice--${tone}`, className].filter(Boolean).join(' ')}>
      <p className='sayoPausedNotice__text'>{sayoPausedNoticeText(reason, locale)}</p>
      {/* 残り0回・停止中（stopped）・未参加では要約・候補ボタンも止めるので、「このまま使えます」とは言わない */}
      {(reason === 'paused' || reason === 'closed') && <p className='sayoPausedNotice__sub'>{t(messages, ['stillOk'], locale)}</p>}
    </div>
  );
};
