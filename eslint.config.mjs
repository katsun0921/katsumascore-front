// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from "eslint-plugin-storybook";

import { defineConfig, globalIgnores } from 'eslint/config'
import { fixupPluginRules } from '@eslint/compat'
import nextPlugin from '@next/eslint-plugin-next'
import tseslint from 'typescript-eslint'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import globals from 'globals'
import uiPlugin from './eslint-rules/index.mjs'
import unusedImports from 'eslint-plugin-unused-imports'

const eslintConfig = defineConfig([
  // importプラグインを含むNextプリセットを使わず、必要な検査を直接構成する。
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    plugins: {
      '@next/next': nextPlugin,
      react: fixupPluginRules(react),
      'react-hooks': reactHooks,
      'jsx-a11y': fixupPluginRules(jsxA11y),
    },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      'react/no-unknown-property': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/jsx-no-target-blank': 'off',
      'jsx-a11y/alt-text': ['warn', { elements: ['img'], img: ['Image'] }],
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/aria-proptypes': 'warn',
      'jsx-a11y/aria-unsupported-elements': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/role-supports-aria-props': 'warn',
    },
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': 'warn',
      '@typescript-eslint/no-unused-expressions': 'warn',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'storybook-static/**',
    'next-env.d.ts',
    'node_modules/**',
    'katsumascore_design_system/**',
    'katsumascore_wordpress_theme/**',
    'docs/**',
  ]),
  // ─────────────────────────────────────────────────────────────────────────────
  // katsumascore-ui: Architecture enforcement rules
  //
  // These rules protect component responsibility boundaries, styling conventions,
  // and variant patterns. Violations are errors, not warnings — they signal a
  // design decision that must be reconsidered, not just cleaned up later.
  // ─────────────────────────────────────────────────────────────────────────────
  {
    plugins: {
      'katsumascore-ui': uiPlugin,
    },

    files: ['src/components/**/*.tsx', 'src/components/**/*.ts'],
    ignores: ['**/*.stories.tsx', '**/*.stories.ts'],

    rules: {
      // Components must not call fetch() — data belongs in lib/ or page props
      'katsumascore-ui/no-fetch-in-component': 'error',

      // No hex colors in JSX inline styles — use SCSS variables or CSS tokens
      'katsumascore-ui/no-hardcoded-hex-color': 'error',

      // No hardcoded font-family — use design tokens (var(--font-*))
      'katsumascore-ui/no-hardcoded-font-family': 'error',

      // No variant prop with layout values (grid/list/overlay/left/right/…)
      // Separate components should be created for each layout variant
      'katsumascore-ui/no-variant-layout-prop': 'error',

      // PostSection must never import or render PostCard directly
      'katsumascore-ui/no-postsection-direct-postcard': 'error',

      // PostList must not own section headings (h1–h3)
      'katsumascore-ui/no-postlist-section-title': 'error',

      // Enforce strict TypeScript — no implicit any allowed
      '@typescript-eslint/no-explicit-any': 'error',

      // UI text must go through i18n.ts — no hardcoded Japanese or English words
      // Phase 1: warn (will be promoted to error once coverage is sufficient)
      'katsumascore-ui/no-hardcoded-i18n': 'warn',

      // No direct font-size values — use design tokens (var(--font-size-*))
      'katsumascore-ui/no-direct-font-size': 'error',

      // No arbitrary spacing, hardcoded breakpoints, max-width, or inline spacing props
      'katsumascore-ui/no-design-violation': 'error',
    },
    // ■ i18nファイルだけ例外
      files: ['**/i18n*.ts'],
      rules: {
        'katsumascore-ui/no-hardcoded-i18n': 'off',
      },
  },
  // ─────────────────────────────────────────────────────────────────────────────
  // font-weight は 400 / 500 / 700 のみ（AGENTS.md「font-weight は3段階」）
  // 見出しの Kaisei Tokumin は 400 / 700 しか読み込まないため、書体ごとの見た目のずれを防ぐ。
  // ─────────────────────────────────────────────────────────────────────────────
  {
    plugins: {
      'katsumascore-ui': uiPlugin,
    },
    files: ['src/**/*.tsx'],
    rules: {
      'katsumascore-ui/no-unsupported-font-weight': 'error',
    },
  },
  // ─────────────────────────────────────────────────────────────────────────────
  // Arrow functions only — no function declarations or named function expressions
  // Applies to all src/ TS/TSX files (stories excluded)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      semi: ['error', 'always'],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'FunctionDeclaration',
          message: 'Use arrow functions instead of function declarations.',
        },
        {
          selector: 'FunctionExpression:not([async]):not([generator])',
          message: 'Use arrow functions instead of function expressions.',
        },
      ],
    },
  },
  // ─────────────────────────────────────────────────────────────────────────────
  // unused-imports: Auto-fixable unused import detection
  // ─────────────────────────────────────────────────────────────────────────────
  {
    plugins: {
      'unused-imports': unusedImports,
    },
    rules: {
      'unused-imports/no-unused-imports': 'error',
    },
  },
  // ─────────────────────────────────────────────────────────────────────────────
  // Reactルールの有効化範囲は既存設定を維持する。
  // ESLint 10のAPI互換性は上記の@eslint/compatで補完する。
  // ─────────────────────────────────────────────────────────────────────────────
  {
    rules: {
      'react/display-name': 'off',
      'react/jsx-key': 'off',
      'react/jsx-no-comment-textnodes': 'off',
      'react/jsx-no-duplicate-props': 'off',
      'react/jsx-no-target-blank': 'off',
      'react/jsx-no-undef': 'off',
      'react/jsx-uses-react': 'off',
      'react/jsx-uses-vars': 'off',
      'react/no-children-prop': 'off',
      'react/no-danger-with-children': 'off',
      'react/no-deprecated': 'off',
      'react/no-direct-mutation-state': 'off',
      'react/no-find-dom-node': 'off',
      'react/no-is-mounted': 'off',
      'react/no-render-return-value': 'off',
      'react/no-string-refs': 'off',
      'react/no-unescaped-entities': 'off',
      'react/no-unknown-property': 'off',
      'react/no-unsafe': 'off',
      'react/prop-types': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/require-render-return': 'off',
    },
  },
  ...storybook.configs["flat/recommended"]
])

export default eslintConfig
