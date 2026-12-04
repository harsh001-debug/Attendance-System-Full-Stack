import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import hooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['**/dist/**', '**/coverage/**', '.aislop/**'] },
  js.configs.recommended,
  { files: ['server/**/*.js', 'client/vite.config.js'], languageOptions: { globals: globals.node } },
  {
    files: ['client/src/**/*.{js,jsx}'],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react, 'react-hooks': hooks },
    rules: { 'react/jsx-uses-vars': 'error', ...hooks.configs.recommended.rules },
  },
];
