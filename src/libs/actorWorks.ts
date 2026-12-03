/**
 * キャストの出演作品（フィルモグラフィー）をブラウザから取得する。
 * 通信は `/api/actor-works`（`src/pages/api/actor-works.ts`）経由で行い、コンポーネントからは直接 fetch しない。
 */

/** 出演作品1件。`character` は役名（未登録なら無し）。 */
export type ActorOtherWork = { title: string; href: string; character?: string };

/**
 * 人物 ID の出演作品を `/api/actor-works` から取得する。
 *
 * @param personId — WordPress の人物（person）ID。
 * @param excludePostId — 結果から除外する投稿 ID（表示中の記事自身）。
 * @returns 出演作品の配列。通信失敗・非 2xx のときは `null`（呼び出し側で「無し」として扱う）。
 */
export const fetchActorWorks = async (
  personId: number,
  excludePostId: number,
): Promise<ActorOtherWork[] | null> => {
  try {
    const res = await fetch(`/api/actor-works?personId=${personId}&excludeId=${excludePostId}`);
    if (!res.ok) return null;
    return (await res.json()) as ActorOtherWork[];
  } catch {
    return null;
  }
};
