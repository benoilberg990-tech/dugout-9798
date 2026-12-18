// Lint catches the mistakes that matter most in a game split across modules:
// a name used without being imported, or imported twice. Style is not checked.
import globals from 'globals';

export default [
  { ignores: ['legacy/**', 'node_modules/**'] },
  {
    files: ['js/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser } },
    rules: { 'no-undef': 'error', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error' }
  },
  {
    files: ['js/core/**/*.js'],
    languageOptions: { globals: { localStorage: 'readonly' } },
    rules: { 'no-restricted-globals': ['error', 'document', 'window', 'navigator'] }
  },
  {
    files: ['tests/**/*.mjs', 'tools/**/*.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node } },
    rules: { 'no-undef': 'error' }
  }
];
