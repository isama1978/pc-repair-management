import { MigrationInterface, QueryRunner } from 'typeorm';

/** Movimientos de stock y baja lógica de repuestos. */
export class StockMovements1767400000000 implements MigrationInterface {
  name = 'StockMovements1767400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE inventory ADD COLUMN is_active boolean NOT NULL DEFAULT true`,
    );
    // clock_timestamp() da la hora de la inserción y now() la del inicio de la
    // transacción: con ajustes simultáneos, now() desordenaría los movimientos.
    await queryRunner.query(`
      CREATE TABLE stock_movements (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        part_id uuid NOT NULL REFERENCES inventory (id) ON DELETE RESTRICT,
        type varchar(30) NOT NULL CHECK (type IN (
          'STOCK_INICIAL', 'INGRESO', 'EGRESO',
          'USO_EN_ORDEN', 'DEVOLUCION_DE_ORDEN'
        )),
        quantity integer NOT NULL CHECK (quantity > 0),
        stock_after integer NOT NULL CHECK (stock_after >= 0),
        reason text,
        user_id uuid REFERENCES users (id) ON DELETE SET NULL,
        order_id uuid REFERENCES repair_orders (id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX stock_movements_part_idx ON stock_movements (part_id, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX stock_movements_order_idx ON stock_movements (order_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE stock_movements`);
    await queryRunner.query(`ALTER TABLE inventory DROP COLUMN is_active`);
  }
}
