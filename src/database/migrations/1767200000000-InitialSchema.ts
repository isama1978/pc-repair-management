import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema inicial. Reproduce el DDL que se había creado a mano en Neon.
 *
 * Si la base ya tiene ese esquema, no lo toca: la migración solo queda
 * registrada como aplicada y las siguientes parten de ahí.
 */
export class InitialSchema1767200000000 implements MigrationInterface {
  name = 'InitialSchema1767200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('repair_orders')) return;

    await queryRunner.query(`
      CREATE TYPE order_status AS ENUM (
        'RECIBIDO', 'DIAGNOSTICANDO', 'PRESUPUESTADO', 'ESPERANDO_REPUESTO',
        'REPARANDO', 'TESTEANDO', 'LISTO', 'ENTREGADO', 'CANCELADO'
      )
    `);
    await queryRunner.query(`CREATE TYPE user_role AS ENUM ('ADMIN', 'TECH')`);

    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email varchar(255) NOT NULL UNIQUE,
        password_hash text NOT NULL,
        full_name varchar(100) NOT NULL,
        role user_role NOT NULL DEFAULT 'TECH',
        is_active boolean DEFAULT true,
        created_at timestamptz DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE clients (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name varchar(255) NOT NULL,
        phone varchar(20),
        email varchar(255),
        address text,
        notes text,
        created_at timestamptz DEFAULT now(),
        dni varchar(40) NOT NULL UNIQUE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE inventory (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sku varchar(50) NOT NULL UNIQUE,
        name_key varchar(100) NOT NULL,
        category varchar(50),
        stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
        unit_price numeric(12, 2) NOT NULL DEFAULT 0.00,
        min_stock_alert integer DEFAULT 2,
        updated_at timestamptz DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE repair_orders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        folio serial NOT NULL UNIQUE,
        client_id uuid NOT NULL REFERENCES clients (id) ON DELETE RESTRICT,
        technician_id uuid REFERENCES users (id) ON DELETE SET NULL,
        equipment_type varchar(50) NOT NULL,
        brand varchar(50) NOT NULL,
        model varchar(50),
        serial_number varchar(100),
        aesthetic_condition text,
        reported_failure text NOT NULL,
        technical_diagnosis text,
        status order_status DEFAULT 'RECIBIDO',
        labor_cost numeric(12, 2) DEFAULT 0.00,
        total_amount numeric(12, 2) DEFAULT 0.00,
        entry_date timestamptz DEFAULT now(),
        delivery_date timestamptz,
        modify_date timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(`
      CREATE TABLE order_parts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id uuid NOT NULL REFERENCES repair_orders (id) ON DELETE CASCADE,
        part_id uuid NOT NULL REFERENCES inventory (id) ON DELETE RESTRICT,
        quantity integer NOT NULL CHECK (quantity > 0),
        price_at_snapshot numeric(12, 2) NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE order_history (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id uuid NOT NULL REFERENCES repair_orders (id) ON DELETE CASCADE,
        user_id uuid REFERENCES users (id) ON DELETE SET NULL,
        previous_status order_status,
        new_status order_status NOT NULL,
        notes text,
        changed_at timestamptz DEFAULT now(),
        serial_number varchar(100),
        aesthetic_condition text,
        reported_failure text,
        technical_diagnosis text,
        labor_cost numeric(12, 2),
        total_amount numeric(12, 2)
      )
    `);
  }

  // Revertirla borraría todas las tablas, incluso en una base que ya existía.
  public down(): Promise<void> {
    return Promise.reject(
      new Error(
        'El esquema inicial no se revierte. Para empezar de cero en local: docker compose down -v',
      ),
    );
  }
}
