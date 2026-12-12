import { fileURLToPath } from 'node:url';

const productionSources = fileURLToPath(new URL('./src/styles/production-tailwind-sources.cjs', import.meta.url));

export default {
  plugins: {
    [productionSources]: process.env.NODE_ENV === 'production'
      ? { hideSayo: process.env.NEXT_PUBLIC_SAYO_ENABLED !== '1' }
      : false,
    '@tailwindcss/postcss': {},
  },
};
