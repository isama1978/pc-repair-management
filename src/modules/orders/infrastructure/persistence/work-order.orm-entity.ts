import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../../../../shared/infrastructure/persistence/numeric.transformer';
import { UserOrmEntity } from '../../../auth/infrastructure/persistence/user.orm-entity';
import { ClientOrmEntity } from '../../../clients/infrastructure/persistence/client.orm-entity';

@Entity('repair_orders')
export class WorkOrderOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true }) // Postgres maneja el SERIAL automáticamente
  folio: number;

  @Column({ name: 'client_id' })
  clientId: string;

  @ManyToOne(() => ClientOrmEntity)
  @JoinColumn({ name: 'client_id' })
  client: ClientOrmEntity;

  @Column({ name: 'technician_id', nullable: true })
  technicianId?: string;

  @ManyToOne(() => UserOrmEntity)
  @JoinColumn({ name: 'technician_id' })
  technician?: UserOrmEntity | null;

  @Column({ name: 'equipment_type' })
  equipmentType: string;

  @Column()
  brand: string;

  @Column({ type: 'varchar', nullable: true })
  model: string | null;

  @Column({ name: 'serial_number', type: 'varchar', nullable: true })
  serialNumber: string | null;

  @Column({ name: 'aesthetic_condition', type: 'text', nullable: true })
  aestheticCondition: string | null;

  @Column({ name: 'reported_failure', type: 'text' })
  reportedFailure: string;

  @Column({ name: 'technical_diagnosis', type: 'text', nullable: true })
  technicalDiagnosis: string | null;

  @Column({ type: 'varchar', default: 'RECIBIDO' })
  status: string;

  // Adaptado de estimated_price a labor_cost según tu SQL
  @Column({
    type: 'numeric',
    name: 'labor_cost',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  laborCost: number;

  // Adaptado de final_price a total_amount según tu SQL
  @Column({
    type: 'numeric',
    name: 'total_amount',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  totalAmount: number;

  @CreateDateColumn({ name: 'entry_date', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'modify_date',
    type: 'timestamp',
    nullable: false, // 👈 Queremos que siempre tenga un valor
    default: () => 'CURRENT_TIMESTAMP', // 👈 Para registros nuevos y existentes
  })
  updatedAt: Date;

  @Column({ name: 'delivery_date', type: 'timestamptz', nullable: true })
  deliveryDate: Date | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason: string | null;
}
