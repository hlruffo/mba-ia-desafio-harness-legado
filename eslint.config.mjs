import js from '@eslint/js'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', 'kit-gates/**', '.balcao-runtime/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['api/src/**/*.{ts,tsx}', 'web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', Buffer: 'readonly', setTimeout: 'readonly', clearInterval: 'readonly', localStorage: 'readonly', fetch: 'readonly', FormData: 'readonly', URL: 'readonly', document: 'readonly', window: 'readonly' } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-unused-vars': 'off',
    },
  },
)
