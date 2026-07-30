import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/test/integration/', '/test/e2e/'],
  transform: {
    '^.+\\.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.json',
      },
    ],
  },
  // Measured surface: domain (invariants) + thin application/shared helpers under unit test.
  // Presentation/infra persistence are proven by integration/e2e, not this gate.
  collectCoverageFrom: [
    'src/modules/*/domain/**/*.ts',
    'src/shared/domain/**/*.ts',
    'src/modules/*/application/rbac/**/*.ts',
    'src/health.controller.ts',
    'src/modules/inventory/infrastructure/jobs/low-stock.types.ts',
    '!**/domain/repositories/**',
    '!src/shared/domain/index.ts',
  ],
  coverageDirectory: './coverage',
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
    './src/modules/inventory/domain/': {
      branches: 75,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    './src/modules/identity/domain/': {
      branches: 75,
      functions: 85,
      lines: 90,
      statements: 90,
    },
    './src/modules/catalogue/domain/': {
      branches: 70,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    './src/modules/warehousing/domain/': {
      branches: 70,
      functions: 85,
      lines: 90,
      statements: 90,
    },
    './src/shared/domain/': {
      branches: 70,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  clearMocks: true,
};

export default config;
