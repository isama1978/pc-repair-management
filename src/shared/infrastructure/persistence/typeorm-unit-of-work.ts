import { AsyncLocalStorage } from 'async_hooks';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { UnitOfWork } from '../../application/unit-of-work';

@Injectable()
export class TypeOrmUnitOfWork extends UnitOfWork {
  // Cada pedido ve solo su propia transacción, aunque haya varios a la vez.
  private readonly current = new AsyncLocalStorage<EntityManager>();

  constructor(private readonly dataSource: DataSource) {
    super();
  }

  /**
   * Manager de la transacción en curso, o el general si no hay ninguna.
   * Los repositorios deben pedirlo en cada operación, nunca guardarlo.
   */
  get manager(): EntityManager {
    return this.current.getStore() ?? this.dataSource.manager;
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    // Si ya hay una transacción, se suma a ella en vez de abrir otra conexión.
    if (this.current.getStore()) return work();

    return this.dataSource.transaction((manager) =>
      this.current.run(manager, work),
    );
  }
}
