/** ai-chat と同じ上限（Unicodeコードポイントで200文字）を超えているか調べる */
export const isSayoInputTooLong = (text: string): boolean => Array.from(text).length > 200;
