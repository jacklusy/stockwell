/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies make the graph unreadable and hide real coupling.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'domain-must-stay-pure',
      severity: 'error',
      comment: 'Domain layer depends on nothing external.',
      from: {
        path: '^src/(shared/domain|modules/[^/]+/domain)',
      },
      to: {
        path: 'node_modules/(?!tslib)',
        pathNot: '^src/',
      },
    },
    {
      name: 'domain-no-nestjs-typeorm',
      severity: 'error',
      from: {
        path: '^src/(shared/domain|modules/[^/]+/domain)',
      },
      to: {
        path: 'node_modules/(@nestjs|typeorm|ioredis|bullmq|pg)',
      },
    },
    {
      name: 'application-no-nestjs-typeorm',
      severity: 'error',
      comment: 'Use cases must not import NestJS or TypeORM.',
      from: {
        path: '^src/(shared/application|modules/[^/]+/application)',
      },
      to: {
        path: 'node_modules/(@nestjs|typeorm)',
      },
    },
    {
      name: 'presentation-no-infrastructure',
      severity: 'error',
      from: {
        path: '^src/modules/[^/]+/presentation',
      },
      to: {
        path: '^src/modules/[^/]+/infrastructure',
      },
    },
    {
      name: 'no-orphans',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '^src/main\\.ts$',
          '\\.spec\\.ts$',
          '^src/database/migrations/',
          '^src/database/seeds/',
          '^src/shared/application/',
          '^src/shared/domain/index\\.ts$',
          '^src/config/env\\.ts$',
          '\\.input\\.ts$',
          '\\.output\\.ts$',
        ],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    tsConfig: {
      fileName: 'tsconfig.json',
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
      mainFields: ['main', 'types', 'typings'],
    },
    reporterOptions: {
      text: {
        highlightFocused: true,
      },
    },
  },
};
