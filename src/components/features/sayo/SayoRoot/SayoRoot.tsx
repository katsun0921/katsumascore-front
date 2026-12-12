import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

/*
 * サヨの表示・停止を決める環境変数は、このファイルの1か所だけで読む（docs/develop/sayo_chat_spec.md §4.1）。
 * - `process.env.NEXT_PUBLIC_*` はビルド時に文字列へ置き換わる。比較をこのファイルに直接書くのは、
 *   ビルドが「使わない側」を消せるようにするため（定数を別ファイルから import すると、チャンクが作られてしまうことがある）
 * - `1` だけをオンとみなす。未設定はオフ
 */

/** 表示がオンのときだけ読み込む。オフのビルドでは null になり、サヨのチャンクは作られない */
const SayoConnectedProvider = process.env.NEXT_PUBLIC_SAYO_ENABLED === '1'
  ? dynamic(() => import('@/components/features/sayo/SayoConnectedProvider').then((m) => m.SayoConnectedProvider))
  : null;

/** 会話（LLM）だけを止めるか */
const SAYO_PAUSED = process.env.NEXT_PUBLIC_SAYO_PAUSED === '1';

export type SayoRootProps = {
  /** 候補ボタンの文言 */
  chips: string[];
  /** リストページのカテゴリ（TOPは未指定） */
  category?: string;
  /** ページ本体。サヨを出さないときも、そのまま描く */
  children: ReactNode;
};

/**
 * TOP・リストに置くサヨの入口（G8 で HomeTemplate・ListTemplate を包む）。
 * 表示がオフなら children だけを描き、サヨのコードを読み込まず、ai-chat へも通信しない。
 * オンなら SayoConnectedProvider で包む（SSR でも children はそのまま描かれ、ページ本体の HTML は変わらない）。
 * DOM を持たない（Fragment）ため data-component は付けない。
 */
export const SayoRoot = ({ chips, category, children }: SayoRootProps) => {
  if (!SayoConnectedProvider) return <>{children}</>;
  return (
    <SayoConnectedProvider chips={chips} category={category} paused={SAYO_PAUSED}>
      {children}
    </SayoConnectedProvider>
  );
};
