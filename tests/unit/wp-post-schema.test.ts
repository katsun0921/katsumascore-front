import assert from 'node:assert/strict';
import test from 'node:test';

import { mapWPPostToPost, parseWPPostUnknown } from '../../src/libs/api/wordpress/transform';
import { mapProductionStudiosFromParsedWp } from '../../src/libs/buildPostDetailFromWp/creditsActors';
import { MOCK_WP_POSTS } from '../../src/mocks/wp/mockWpDataset';

const samplePost = MOCK_WP_POSTS[0];

test('年齢区分が未設定でも投稿を一覧から除外しない', () => {
  for (const rating of [undefined, null, false, '']) {
    const raw = { ...samplePost, acf: { ...samplePost.acf, rating } };
    const post = mapWPPostToPost(raw);
    assert.ok(post, `rating=${String(rating)} の投稿が除外された`);
    assert.equal(post.id, String(samplePost.id));
  }
});

test('年齢区分が設定済みの投稿も正規化できる', () => {
  const raw = { ...samplePost, acf: { ...samplePost.acf, rating: 'pg12' } };
  const parsed = parseWPPostUnknown(raw);
  assert.equal(parsed?.acf?.rating, 'pg12');
  const post = mapWPPostToPost(raw);
  assert.ok(post);
  assert.equal(post.id, String(samplePost.id));
});

/** アイキャッチの `media_details` を差し替えた投稿を作る。 */
const withMediaDetails = (mediaDetails: unknown) => ({
  ...samplePost,
  _embedded: {
    ...samplePost._embedded,
    'wp:featuredmedia': [{ source_url: '/media/2026/01/full.jpg', media_details: mediaDetails }],
  },
});

test('アイキャッチの縮小画像情報が欠けていても投稿を除外せず、原寸画像を使う', () => {
  for (const mediaDetails of [undefined, null, false, '', [], {}, { width: 1920, height: 1080 }, { sizes: [] }]) {
    const post = mapWPPostToPost(withMediaDetails(mediaDetails));
    assert.ok(post, `media_details=${JSON.stringify(mediaDetails)} の投稿が除外された`);
    assert.equal(post.image, '/media/2026/01/full.jpg');
    assert.equal(post.imageSmall, undefined);
    assert.equal(post.imageMedium, undefined);
  }
});

test('縮小画像は必要な幅以上で最小のものを選び、トリミング済みサイズは使わない', () => {
  const post = mapWPPostToPost(
    withMediaDetails({
      width: 1920,
      height: 1080,
      sizes: {
        thumbnail: { source_url: '/media/2026/01/full-150x150.jpg', width: 150, height: 150 },
        medium: { source_url: '/media/2026/01/full-300x169.jpg', width: 300, height: 169 },
        square: { source_url: '/media/2026/01/full-600x600.jpg', width: 600, height: 600 },
        medium_large: { source_url: '/media/2026/01/full-768x432.jpg', width: 768, height: 432 },
        large: { source_url: '/media/2026/01/full-1024x576.jpg', width: 1024, height: 576 },
        full: { source_url: '/media/2026/01/full.jpg', width: 1920, height: 1080 },
      },
    }),
  );
  assert.ok(post);
  assert.equal(post.image, '/media/2026/01/full.jpg');
  assert.equal(post.imageSmall, '/media/2026/01/full-768x432.jpg');
  assert.equal(post.imageMedium, '/media/2026/01/full-768x432.jpg');
});

test('原寸が小さく縮小画像が無いときは原寸画像を使う', () => {
  const post = mapWPPostToPost(
    withMediaDetails({
      width: 400,
      height: 225,
      sizes: { medium: { source_url: '/media/2026/01/full-300x169.jpg', width: 300, height: 169 } },
    }),
  );
  assert.ok(post);
  assert.equal(post.imageSmall, undefined);
  assert.equal(post.imageMedium, undefined);
});

/** 制作会社の ACF を差し替えた投稿を解析し、表示用の制作会社を返す。 */
const productionStudiosOf = (acf: Record<string, unknown>, locale = 'ja') => {
  const parsed = parseWPPostUnknown({ ...samplePost, acf: { ...samplePost.acf, ...acf } });
  assert.ok(parsed, `acf=${JSON.stringify(acf)} の投稿が除外された`);
  return mapProductionStudiosFromParsedWp(parsed, locale);
};

const companyStudio = [{ ID: 1, post_title: '登録済み会社', post_name: 'registered' }];

test('制作会社のテキスト入力が未設定・オフ・空なら company CPT の制作会社を使う', () => {
  for (const group of [
    undefined,
    null,
    false,
    '',
    [],
    { is_production_studio_text: null, production_studio_text: null },
    { is_production_studio_text: false, production_studio_text: '未登録会社' },
    { is_production_studio_text: true, production_studio_text: '' },
    { is_production_studio_text: true, production_studio_text: null },
  ]) {
    const studios = productionStudiosOf({ production_studio: companyStudio, production_studio_text_fields: group });
    assert.deepEqual(studios.map((s) => s.name), ['登録済み会社']);
    assert.match(studios[0].href ?? '', /\/company\/registered$/);
  }
});

test('制作会社のテキスト入力がオンなら company CPT より優先し、リンクなしで返す', () => {
  const group = {
    is_production_studio_text: true,
    production_studio_text: '東宝 / Toho Co., Ltd.、C&amp;I、、C&I',
  };
  const acf = { production_studio: companyStudio, production_studio_text_fields: group };
  assert.deepEqual(productionStudiosOf(acf), [{ name: '東宝' }, { name: 'C&I' }]);
  assert.deepEqual(productionStudiosOf(acf, 'en'), [{ name: 'Toho Co., Ltd.' }, { name: 'C&I' }]);
  assert.deepEqual(productionStudiosOf({ ...acf, production_studio: false }), [{ name: '東宝' }, { name: 'C&I' }]);
});

test('制作会社のテキストはHTMLタグを除去し、文字参照を一度だけデコードする', () => {
  const group = {
    is_production_studio_text: true,
    production_studio_text: '映像社 / <b>&lt;A&gt; Pictures</b>、C&amp;amp;I',
  };
  assert.deepEqual(productionStudiosOf({ production_studio_text_fields: group }, 'en'), [
    { name: '<A> Pictures' },
    { name: 'C&amp;I' },
  ]);
});
