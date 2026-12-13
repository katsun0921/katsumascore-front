import { useEffect, useRef, useState } from 'react';
import { SayoShelf } from '@/components/ui-section/SayoShelf';
import { useLocale } from '@/i18n/provider';
import { t } from '@/i18n/t';
import { formatSayoConversation, formatSayoConversationTime, visibleSayoReply } from '@/libs/sayoConversation';
import type { SayoConversationFormat } from '@/libs/sayoConversation';
import type { SayoConversationTurn } from '@/types/sayo';
import { messages } from './i18n';

type SayoConversationLogProps = {
  turns: readonly SayoConversationTurn[];
  hiddenReply: string;
  onClose: () => void;
};

/** ノベル画面で表示した往復を並べ、選んだ形式で手動コピーする */
export const SayoConversationLog = ({ turns, hiddenReply, onClose }: SayoConversationLogProps) => {
  const locale = useLocale();
  const m = (path: string[]) => t(messages, path, locale);
  const [format, setFormat] = useState<SayoConversationFormat>('sheet');
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState<{ content: string } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const copyRequest = useRef(0);

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    if (!fallback) return;
    fallbackRef.current?.focus();
    fallbackRef.current?.select();
  }, [fallback]);
  useEffect(() => () => { copyRequest.current += 1; }, []);

  const selectFormat = (value: SayoConversationFormat) => {
    copyRequest.current += 1;
    setFormat(value);
    setCopied(false);
    setFallback(null);
  };

  const copy = async (selection: readonly SayoConversationTurn[], firstNumber = 1) => {
    const request = ++copyRequest.current;
    const content = formatSayoConversation(selection, format, { hiddenReply, exportedAt: Date.now(), firstNumber });
    setFallback(null);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(content);
      if (request === copyRequest.current) setCopied(true);
    } catch {
      if (request === copyRequest.current) setFallback({ content });
    }
  };

  return (
    <aside data-component='SayoConversationLog' id='sayoNovelLog' className='sayoConversationLog' aria-label={m(['title'])}>
      <header className='sayoConversationLog__header'>
        <h3>{m(['title'])}</h3>
        <button ref={closeRef} type='button' aria-label={m(['close'])} onClick={onClose}>✕</button>
      </header>
      <div className='sayoConversationLog__body'>
        {turns.length === 0 && <p>{m(['empty'])}</p>}
        {turns.length > 0 && (
          <div className='sayoConversationLog__stack'>
            <fieldset className='sayoConversationLog__formats'>
              <legend>{m(['format', 'label'])}</legend>
              <label><input type='radio' name='sayo-copy-format' checked={format === 'sheet'} onChange={() => selectFormat('sheet')} />{m(['format', 'sheet'])}</label>
              <label><input type='radio' name='sayo-copy-format' checked={format === 'text'} onChange={() => selectFormat('text')} />{m(['format', 'text'])}</label>
            </fieldset>
            <button type='button' onClick={() => void copy(turns)}>{m(['copy', 'all'])}</button>
            <p className='sayoConversationLog__note'>{m(['copy', 'caution'])}</p>
            <p role='status'>{copied && m(['copy', 'done'])}</p>
            {fallback && (
              <label className='sayoConversationLog__stack sayoConversationLog__fallback'>
                {m(['copy', 'fallback'])}
                <textarea ref={fallbackRef} readOnly value={fallback.content} rows={5} />
              </label>
            )}
          </div>
        )}
        {turns.length > 0 && (
          <ol className='sayoConversationLog__stack' role='list'>
            {turns.map((turn, index) => (
              // 往復は末尾に追加するだけ。ネタバレを開いても表示順とキーは変わらない
              <li key={`${turn.sentAt}-${index}`} className='sayoConversationLog__stack sayoConversationLog__turn'>
                <p className='sayoConversationLog__meta'>
                  <span>{index + 1}</span>
                  <time dateTime={new Date(turn.sentAt).toISOString()}>{formatSayoConversationTime(turn.sentAt)}</time>
                  <span>{turn.status}</span>
                  <span>{m(['turn', 'remaining'])} {turn.remaining}</span>
                  {turn.spoiler && <span>{m(['turn', 'spoiler'])}</span>}
                </p>
                <p className='sayoConversationLog__message'><strong>{m(['turn', 'user'])}</strong>{turn.question}</p>
                <p className='sayoConversationLog__message sayoConversationLog__reply'><strong>{m(['turn', 'sayo'])}</strong>{visibleSayoReply(turn, hiddenReply)}</p>
                <SayoShelf articles={turn.articles} />
                <button type='button' onClick={() => void copy([turn], index + 1)}>{m(['copy', 'turn'])}</button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
};
