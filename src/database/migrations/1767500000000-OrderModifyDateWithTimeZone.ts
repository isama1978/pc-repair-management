import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * modify_date era la única fecha sin zona horaria, y la API la interpretaba en
 * la hora local de la máquina. Los valores existentes se guardaron en UTC.
 */
export class OrderModifyDateWithTimeZone1767500000000 implements MigrationInterface {
  name = 'OrderModifyDateWithTimeZone1767500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE repair_orders
        ALTER COLUMN modify_date TYPE timestamptz
        USING modify_date AT TIME ZONE 'UTC'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE repair_orders
        ALTER COLUMN modify_date TYPE timestamp
        USING modify_date AT TIME ZONE 'UTC'
    `);
  }
}
