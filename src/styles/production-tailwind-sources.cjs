// 本番の状態に合わせて、共通のユーティリティ生成から非表示の部品を除外する。
const devtoolsSources = ['../components/features/devtools/**/*'];
const sayoSources = [
  '../components/features/sayo/**/*',
  '../components/ui-parts/Sayo*/**/*',
  '../components/ui-section/Sayo*/**/*',
  '../ui-proposals/sayo-chat/**/*',
];

module.exports = ({ hideSayo }) => ({
  postcssPlugin: 'katsumascore-production-tailwind-sources',
  Once(root) {
    const tailwindImport = root.nodes.find((node) => (
      node.type === 'atrule' && node.name === 'import' && node.params === '"tailwindcss"'
    ));
    if (!tailwindImport) return;
    const excludedSources = hideSayo ? [...devtoolsSources, ...sayoSources] : devtoolsSources;
    for (const source of excludedSources) {
      root.append({ name: 'source', params: `not "${source}"` });
    }
  },
});
