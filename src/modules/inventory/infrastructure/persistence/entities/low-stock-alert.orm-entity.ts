import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'low_stock_alerts' })
export class LowStockAlertOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ name: 'alert_day', type: 'date' })
  alertDay!: string;

  @Column({ name: 'on_hand_quantity', type: 'numeric', precision: 18, scale: 3 })
  onHandQuantity!: string;

  @Column({ name: 'reorder_point', type: 'numeric', precision: 18, scale: 3 })
  reorderPoint!: string;

  @Column({ name: 'correlation_id', type: 'varchar', length: 128 })
  correlationId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
