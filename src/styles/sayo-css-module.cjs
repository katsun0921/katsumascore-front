// 本番ビルド（webpack）の PostCSS で、SayoProvider.module.scss だけを CSS Modules 用に整える。
// - 各部品の @keyframes は、:global の中の animation から名前で参照される。CSS Modules が名前を変えると
//   アニメーションが効かないので、:global(名前) にして変えないようにする
// - :global(名前) の @keyframes は pure 検査で拒否されるため、先頭に cssmodules-pure-no-check を置く
// - Tailwind が出力する @layer properties のフォールバックもサヨの範囲に閉じる
// 部品の SCSS を書き換えないのは、開発サーバー・Storybook では同じ SCSS を全ページ共通の CSS として読み込むため。
const TARGET = /[\\/]SayoProvider\.module\.scss$/;

module.exports = () => ({
  postcssPlugin: 'katsumascore-sayo-css-module',
  OnceExit(root, { Comment }) {
    if (!TARGET.test(root.source?.input?.file ?? '')) return;
    root.walkAtRules('keyframes', (rule) => {
      if (!rule.params.startsWith(':global(')) rule.params = `:global(${rule.params})`;
    });
    root.walkAtRules('layer', (layer) => {
      if (layer.params !== 'properties') return;
      layer.walkRules((rule) => {
        rule.selector = rule.selectors.map((selector) => `:where(.scope) ${selector}`).join(', ');
      });
    });
    root.prepend(new Comment({ text: 'cssmodules-pure-no-check' }));
  },
});
module.exports.postcss = true;
