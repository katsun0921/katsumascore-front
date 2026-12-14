// 本番の共通 CSS から開発者ツールとサヨを除外する。サヨのユーティリティは SayoProvider.module.scss が生成する。
const excludedSources = [
  '../components/features/devtools/**/*',
  '../components/features/sayo/**/*',
  '../components/ui-parts/Sayo*/**/*',
  '../components/ui-section/Sayo*/**/*',
  '../ui-proposals/sayo-chat/**/*',
];

module.exports = () => ({
  postcssPlugin: 'katsumascore-production-tailwind-sources',
  Once(root) {
    const tailwindImport = root.nodes.find((node) => (
      node.type === 'atrule' && node.name === 'import' && node.params === '"tailwindcss"'
    ));
    if (!tailwindImport) return;
    for (const source of excludedSources) {
      root.append({ name: 'source', params: `not "${source}"` });
    }
  },
});
module.exports.postcss = true;
