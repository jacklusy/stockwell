import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import boundaries from 'eslint-plugin-boundaries';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** @type {import('eslint').Linter.Config[]} */
export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'infra/**', 'docs/**', 'scripts/**', 'load/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
  },
  {
    plugins: {
      import: importPlugin,
      boundaries,
    },
    settings: {
      'import/resolver': {
        typescript: {
          project: './tsconfig.json',
        },
      },
      'boundaries/elements': [
        { type: 'shared-domain', pattern: 'src/shared/domain/**' },
        { type: 'shared-application', pattern: 'src/shared/application/**' },
        { type: 'shared-infrastructure', pattern: 'src/shared/infrastructure/**' },
        { type: 'shared-presentation', pattern: 'src/shared/presentation/**' },
        { type: 'module-domain', pattern: 'src/modules/*/domain/**' },
        { type: 'module-application', pattern: 'src/modules/*/application/**' },
        { type: 'module-infrastructure', pattern: 'src/modules/*/infrastructure/**' },
        { type: 'module-presentation', pattern: 'src/modules/*/presentation/**' },
        { type: 'config', pattern: 'src/config/**' },
        { type: 'database', pattern: 'src/database/**' },
      ],
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-console': 'error',
      'import/no-cycle': 'error',
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index', 'type'],
          pathGroups: [
            { pattern: '@/shared/**', group: 'internal', position: 'before' },
            { pattern: '@/modules/**', group: 'internal', position: 'after' },
          ],
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            {
              from: ['shared-domain'],
              allow: ['shared-domain'],
            },
            {
              from: ['shared-application'],
              allow: ['shared-domain', 'shared-application'],
            },
            {
              from: ['shared-infrastructure'],
              allow: ['shared-domain', 'shared-application', 'shared-infrastructure', 'config'],
            },
            {
              from: ['shared-presentation'],
              allow: ['shared-domain', 'shared-application', 'shared-presentation'],
            },
            {
              from: ['module-domain'],
              allow: ['shared-domain', 'module-domain'],
            },
            {
              from: ['module-application'],
              allow: ['shared-domain', 'shared-application', 'module-domain', 'module-application'],
            },
            {
              from: ['module-infrastructure'],
              allow: [
                'shared-domain',
                'shared-application',
                'shared-infrastructure',
                'module-domain',
                'module-application',
                'module-infrastructure',
                'config',
                'database',
              ],
            },
            {
              from: ['module-presentation'],
              allow: [
                'shared-domain',
                'shared-application',
                'shared-presentation',
                'module-domain',
                'module-application',
                'module-presentation',
              ],
            },
            {
              from: ['config'],
              allow: ['config'],
            },
            {
              from: ['database'],
              allow: ['config', 'database', 'module-infrastructure', 'shared-infrastructure'],
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message:
            'Do not read process.env outside src/config/. Use the typed env export from @/config/env.',
        },
      ],
    },
  },
  {
    files: ['src/config/**/*.ts'],
    rules: {
      'no-restricted-properties': 'off',
    },
  },
  {
    files: ['src/modules/*/domain/**/*.ts', 'src/shared/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', 'typeorm', 'ioredis', 'bullmq', 'pg'],
              message:
                'Domain layer must remain pure — no NestJS, TypeORM, Redis, or HTTP libraries.',
            },
          ],
        },
      ],
    },
  },
  eslintConfigPrettier,
);
