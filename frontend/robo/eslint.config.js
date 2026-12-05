// ESLint do módulo G3: parte do script `check` (lint e tipagem) exigido pelo CI do estacao-smart.
// Analisa o código TypeScript do módulo. O gêmeo 3D (src/gemeo3d/cena3d.js) é JavaScript portado
// do monólito legado, com @ts-nocheck, e fica fora do lint.
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // Regras clássicas dos hooks. As regras do React Compiler (refs, set-state-in-effect)
      // ficam de fora: o congelamento dos mostradores na emergência usa ref durante o render.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
);
