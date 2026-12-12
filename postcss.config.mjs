import { fileURLToPath } from 'node:url';

const productionSources = fileURLToPath(new URL('./src/styles/production-tailwind-sources.cjs', import.meta.url));
const sayoCssModule = fileURLToPath(new URL('./src/styles/sayo-css-module.cjs', import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';

export default {
  plugins: {
    [productionSources]: isProduction
      ? { hideSayo: process.env.NEXT_PUBLIC_SAYO_ENABLED !== '1' }
      : false,
    // 本番ビルドだけ、サヨの CSS をチャンクに分ける CSS Modules を整える（SayoProvider.module.scss）
    [sayoCssModule]: isProduction ? {} : false,
    '@tailwindcss/postcss': {},
  },
};
