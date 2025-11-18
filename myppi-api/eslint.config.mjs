// myppi-api/eslint.config.mjs
import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,

  {
    files: ['**/*.js', '**/*.mjs'],

    // File/folder yang diabaikan oleh ESLint
    ignores: [
      'node_modules/**',
      'dist/**',
      'build/**',
      // Abaikan file-file yang tidak penting
      'hello.js',
      'test-db.js',
    ],

    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },

    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': 'off',
    },
  },
];
