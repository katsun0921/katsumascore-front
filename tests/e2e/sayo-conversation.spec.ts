import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAYO_CONSENT_KEY, SAYO_CONSENT_VERSION } from '../../src/libs/sayoConsent';

const origin = process.env.SAYO_E2E_URL ?? '';
const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://katsumascore.blog';
const invitationKey = 'mock-invitation-g9';
const cookieValue = 'mock-session-cookie-g9';
const card = {
  id: 1002, title: 'テスト用のおすすめ作品', url: new URL('/ja/movie/drive-my-car', siteOrigin).href,
  thumbnail: '', category: '映画', katsumaScore: 4.2, vod: [], vodCheckedAt: '',
};
const post = {
  ...card, id: 1001, title: 'テスト用の最初の作品', url: new URL('/ja/movie/hanataba-review', siteOrigin).href,
};
const answerText = 'おすすめの理由です。\n補足にはタブ\tと"引用"があります。';
const spoilerText = '開くまで伏せる結末の本文です。';
const summaryText = '承認済みのテスト用要約です。';
const firstQuestion = '=見どころを教えて';
const counts = (attempts: { path: string; method: string }[], path: string, method: string) =>
  attempts.filter((attempt) => attempt.path === path && attempt.method === method).length;

const mockAiChat = async (page: Page) => {
  const attempts: { path: string; method: string }[] = [];
  let remaining = 30;
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/chat/')) return route.continue();
    const method = request.method();
    attempts.push({ path: url.pathname, method });
    const hasSession = (await request.headerValue('cookie'))?.includes(`ks_chat=${cookieValue}`);
    if (url.pathname === '/api/chat/join') {
      // 本番の参加ページはai-chatの担当。モックでは仕様どおりクリック後にだけ鍵を送る。
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `
        <!doctype html><html lang="ja"><title>参加</title><button type="button">同意して参加する</button>
        <script>
          const key = new URLSearchParams(location.hash.slice(1)).get('key');
          history.replaceState(null, '', location.pathname);
          document.querySelector('button').onclick = async () => {
            const response = await fetch('/api/chat/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ key }),
            });
            if (!response.ok) return;
            localStorage.setItem(${JSON.stringify(SAYO_CONSENT_KEY)}, ${JSON.stringify(SAYO_CONSENT_VERSION)});
            location.assign('/ja');
          };
        </script></html>
      ` });
    }
    if (url.pathname === '/api/chat/session' && method === 'POST') {
      expect(request.postDataJSON()).toEqual({ key: invitationKey });
      return route.fulfill({
        headers: { 'Set-Cookie': `ks_chat=${cookieValue}; HttpOnly; Secure; Path=/api/chat; SameSite=Lax` },
        json: { joined: true, remaining },
      });
    }
    if (url.pathname === '/api/chat/session') {
      return route.fulfill({ json: hasSession ? { joined: true, remaining } : { joined: false } });
    }
    expect(hasSession).toBe(true);
    if (url.pathname === '/api/chat/health') return route.fulfill({ json: { enabled: true } });
    if (url.pathname === '/api/chat/articles/1001/summary') {
      remaining -= 1;
      return route.fulfill({
        json: { article: post, summarySafe: summaryText, recommendFor: '映画が好きな方', moodTags: ['泣ける'], remaining },
      });
    }
    if (url.pathname === '/api/chat/message') {
      const { message, articleId } = request.postDataJSON();
      expect(articleId).toBe(post.id);
      const base = { articles: [], reply: '', spoiler: false, remaining, expression: 'sorry' };
      if (message === '期限切れ') return route.fulfill({ status: 403, json: { ...base, status: 'session_expired' } });
      if (message === '応答エラー') return route.fulfill({ status: 502, json: { ...base, remaining: 0, status: 'error' } });
      const spoiler = message === '結末を教えて';
      expect([firstQuestion, '🎬'.repeat(200), '結末を教えて']).toContain(message);
      remaining -= 1;
      return route.fulfill({
        json: { status: 'ok', reply: spoiler ? spoilerText : answerText, articles: [card], spoiler, remaining, expression: spoiler ? 'secret' : 'recommend' },
      });
    }
    return route.fulfill({ status: 404 });
  });
  return attempts;
};

const join = async (page: Page) => {
  await page.goto(`${origin}/api/chat/join#key=${invitationKey}`);
  await expect(page).toHaveURL(`${origin}/api/chat/join`);
  await page.getByRole('button', { name: '同意して参加する' }).click();
  await page.waitForURL(`${origin}/ja`);
};

const openNovel = async (page: Page) => {
  const summaryButton = page.locator('[data-component="HomeRanking"] [data-component="SayoFaceButton"]').first();
  await expect(summaryButton).toBeEnabled();
  await summaryButton.click();
  await expect(page.locator('[data-component="SayoSummary"]')).toContainText(summaryText);
  await page.getByRole('button', { name: '詳しく知りたい' }).click();
  const novel = page.locator('[data-component="SayoNovelStage"]');
  await expect(novel).toContainText(summaryText);
  return novel;
};

const send = async (page: Page, question: string) => {
  await page.getByRole('textbox', { name: 'サヨへのメッセージ' }).fill(question);
  await page.getByRole('button', { name: '話す', exact: true }).click();
};

const openLog = async (page: Page) => {
  await page.getByRole('button', { name: '履歴', exact: true }).click();
  return page.getByRole('complementary', { name: 'これまでの会話' });
};

test.describe('サヨの会話（同一オリジンの模擬ai-chat）', () => {
  test.skip(!origin, '表示を有効にしたローカル本番ビルドのURLを SAYO_E2E_URL に設定する');
  test.use({ reducedMotion: 'reduce' });

  test('参加前の無効表示から、質問・カードの表示とシート用／文のコピーまで', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const calls = await mockAiChat(page);
    await page.goto(`${origin}/ja`);
    await expect(page.locator('[data-component="SayoFaceButton"]').first()).toBeDisabled();
    expect(calls).toEqual([{ path: '/api/chat/session', method: 'GET' }]);
    expect(counts(calls, '/api/chat/session', 'POST')).toBe(0);
    await join(page);
    expect(counts(calls, '/api/chat/session', 'POST')).toBe(1);
    const novel = await openNovel(page);
    await send(page, firstQuestion);
    await expect(novel.locator('.sayoNovelWindow__text')).toHaveText(answerText);
    await expect(novel.getByRole('list', { name: 'サヨが棚から出した作品' })).toContainText(card.title);

    const history = await openLog(page);
    const first = history.locator('.sayoConversationLog__turn').first();
    await expect(first).toContainText(firstQuestion);
    const reply = first.locator('.sayoConversationLog__reply').getByText('サヨ', { exact: true });
    await expect(reply).toHaveCSS('display', 'block');
    await expect(reply.locator('..')).toHaveCSS('white-space', 'pre-wrap');
    const visibleReply = await reply.evaluate((label) => label.nextSibling?.textContent);
    expect(visibleReply).toBe(answerText);
    await expect(first.getByRole('link', { name: 'レビューを読む →' })).toHaveAttribute('href', new URL(card.url).pathname);
    const visibleTime = await first.locator('time').innerText();
    await expect(history.getByRole('radio', { name: 'シート用' })).toBeChecked();
    await first.getByRole('button', { name: 'この回答をコピー' }).click();
    await expect(history.getByRole('status')).toHaveText('コピーしました。');
    const readClipboard = () => page.evaluate(() => navigator.clipboard.readText());
    const sheet = [
      visibleTime, '1', `'${firstQuestion}`, 'ok', 'なし', '28',
      `"${visibleReply?.replaceAll('"', '""')}"`, String(card.id), card.title, card.url,
    ].join('\t');
    expect(await readClipboard()).toBe(sheet);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: '履歴', exact: true })).toBeFocused();
    await send(page, '🎬'.repeat(201));
    await expect(novel.getByRole('alert')).toHaveText('200文字までで入力してください。');
    expect(counts(calls, '/api/chat/message', 'POST')).toBe(1);
    await send(page, '🎬'.repeat(200));
    await expect(novel.locator('.sayoNovelWindow__text')).toHaveText(answerText);
    await send(page, '応答エラー');
    await expect(novel.getByRole('alert')).toContainText('返事を受け取れませんでした。');

    await openLog(page);
    await expect(history.locator('.sayoConversationLog__turn')).toHaveCount(3);
    await history.getByRole('radio', { name: '文', exact: true }).check();
    await history.getByRole('button', { name: '会話をすべてコピー' }).click();
    await expect(history.getByRole('status')).toHaveText('コピーしました。');
    const prose = await readClipboard();
    expect(prose).toContain(`質問（${visibleTime}）：${firstQuestion}`);
    expect(prose).toContain(`回答：${visibleReply}`);
    expect(prose).toContain(`記事カード：${card.title}　ID ${card.id}　${card.url}`);
    expect(prose).toContain('status：error　ネタバレ：なし　残り：27\n回答：返事を受け取れませんでした。');
    expect(prose).not.toContain(invitationKey);
    expect(prose).not.toContain(cookieValue);
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).toBe(
      JSON.stringify([{ [SAYO_CONSENT_KEY]: SAYO_CONSENT_VERSION }, {}]),
    );

    await page.keyboard.press('Escape');
    await send(page, '期限切れ');
    await expect(novel.getByRole('alert')).toContainText('参加URLをもう一度開いて');
    await openLog(page);
    await expect(history.locator('.sayoConversationLog__turn')).toHaveCount(3);
    expect(counts(calls, '/api/chat/message', 'POST')).toBe(4);
    await page.reload();
    await openNovel(page);
    await expect(await openLog(page)).toContainText('まだ会話はありません。');
  });

  test('スマホでコピーできない場合は選択済みのテキストを出し、ネタバレは開示後だけ含める', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('clipboard denied')) });
    });
    await mockAiChat(page);
    await join(page);
    const novel = await openNovel(page);
    await send(page, '結末を教えて');
    await expect(novel.getByRole('button', { name: '表示する' })).toBeVisible();
    const history = await openLog(page);
    await expect(history).toContainText('結末に触れる返事です。');
    await expect(history).not.toContainText(spoilerText);
    await history.getByRole('button', { name: 'この回答をコピー' }).click();
    const fallback = history.getByRole('textbox', { name: '選択したテキストを手動でコピーしてください。' });
    await expect(fallback).toBeFocused();
    await expect(fallback).toHaveAttribute('readonly', '');
    const redacted = await fallback.inputValue();
    const selection = await fallback.evaluate((element: HTMLTextAreaElement) => [element.selectionStart, element.selectionEnd]);
    expect(selection).toEqual([0, redacted.length]);
    expect(redacted).toContain('結末に触れる返事です。');
    expect(redacted).not.toContain(spoilerText);
    await history.getByRole('button', { name: '履歴を閉じる' }).click();
    await novel.getByRole('button', { name: '表示する' }).click();
    await expect(novel).toContainText(spoilerText);
    await openLog(page);
    await expect(history).toContainText(spoilerText);
    await history.getByRole('button', { name: '会話をすべてコピー' }).click();
    expect(await fallback.inputValue()).toContain(spoilerText);
    expect(await history.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
