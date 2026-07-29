import { Module } from '@nestjs/common';

import { CLOCK, ID_GENERATOR, TRANSACTION_MANAGER } from '@/shared/application/index';
import { SystemClock } from '@/shared/infrastructure/clock/system-clock';
import { UuidV7IdGenerator } from '@/shared/infrastructure/id/uuid-v7-id-generator';
import { TypeOrmTransactionManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: UuidV7IdGenerator },
    { provide: TRANSACTION_MANAGER, useClass: TypeOrmTransactionManager },
  ],
  exports: [CLOCK, ID_GENERATOR, TRANSACTION_MANAGER],
})
export class SharedModule {}
