import js from '@eslint/js';

const browser = { window: 'readonly', document: 'readonly', performance: 'readonly' };
const node = { console: 'readonly', process: 'readonly', URL: 'readonly', URLSearchParams: 'readonly', Buffer: 'readonly', fetch: 'readonly' };

export default [
  { ignores: ['node_modules/', 'coverage/', 'docs/', '.claude/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...browser, ...node } },
    rules: {
      complexity: ['error', 8],
      'max-depth': ['error', 3],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'no-unused-vars': ['error', { args: 'after-used' }],
      eqeqeq: 'error',
      'prefer-const': 'error',
    },
  },
  {
    // The rules of the world stay free of the page, the clock and chance.
    files: ['src/rules/**/*.js', 'src/board/**/*.js'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'performance', 'Date', 'requestAnimationFrame'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'The rules must be repeatable.' }],
      'no-restricted-imports': ['error', { patterns: ['**/view/*', '**/app/*', '**/server/*'] }],
    },
  },
  {
    // The drawing repeats too: its randomness comes from ink.js.
    files: ['src/view/**/*.js'],
    rules: {
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use makeRandom() from ink.js.' }],
      'no-restricted-imports': ['error', { patterns: ['**/app/*'] }],
    },
  },
  {
    files: ['test/**/*.js'],
    rules: { 'max-lines-per-function': 'off' },
  },
];
