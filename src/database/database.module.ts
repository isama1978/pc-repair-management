import { Global, Module } from '@nestjs/common';
import { UnitOfWork } from '../modules/common/application/unit-of-work';
import { TypeOrmUnitOfWork } from '../modules/common/infrastructure/typeorm-unit-of-work';

// Global: toda la aplicación debe compartir la misma instancia, porque es la
// que sabe qué transacción está en curso.
@Global()
@Module({
  providers: [
    TypeOrmUnitOfWork,
    { provide: UnitOfWork, useExisting: TypeOrmUnitOfWork },
  ],
  exports: [TypeOrmUnitOfWork, UnitOfWork],
})
export class DatabaseModule {}
