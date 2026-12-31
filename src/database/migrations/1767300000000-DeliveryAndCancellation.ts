import { MigrationInterface, QueryRunner } from 'typeorm';

/** Fecha real de entrega y motivo de cancelación. */
export class DeliveryAndCancellation1767300000000 implements MigrationInterface {
  name = 'DeliveryAndCancellation1767300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE repair_orders
        ADD COLUMN delivered_at timestamptz,
        ADD COLUMN cancellation_reason text
    `);
    // En las órdenes ya entregadas, la fecha real quedó en el historial.
    await queryRunner.query(`
      UPDATE repair_orders o
      SET delivered_at = h.changed_at
      FROM (
        SELECT order_id, min(changed_at) AS changed_at
        FROM order_history
        WHERE new_status = 'ENTREGADO'
        GROUP BY order_id
      ) h
      WHERE h.order_id = o.id AND o.status = 'ENTREGADO'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE repair_orders
        DROP COLUMN delivered_at,
        DROP COLUMN cancellation_reason
    `);
  }
}
