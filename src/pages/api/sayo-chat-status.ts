import type { NextApiRequest, NextApiResponse } from 'next';
import { getSayoChatStatus } from '@/libs/api/wordpress/endpoints/sayoChatStatus';
import type { SayoStatus } from '@/types/sayo';

type ResponseData = SayoStatus | { error: string };

/**
 * GET /api/sayo-chat-status?lang=ja — サヨの表示・停止フラグを WordPress から中継する（CSR 専用）。
 * docs/develop/sayo_chat_spec.md §4
 *
 * - 30秒キャッシュ（WP 側も30秒。保存から全利用者に効くまで最大およそ1分）
 * - 確かめられないときは 503 を返し、キャッシュしない。フロントは取得の失敗を「出さない」と扱う
 *   （失敗を 200 でキャッシュすると、復旧後もしばらくサヨが出ないため）
 */
const handler = async (req: NextApiRequest, res: NextApiResponse<ResponseData>) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'method not allowed' });
    return;
  }
  const lang = req.query['lang'] === 'en' ? 'en' : 'ja';
  const status = await getSayoChatStatus(lang);
  if (!status) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({ error: 'status unavailable' });
    return;
  }
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=30');
  res.status(200).json(status);
};

export default handler;
