import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'stock_movements' })
export class StockMovementOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ name: 'location_id', type: 'uuid' })
  locationId!: string;

  @Column({ type: 'text' })
  type!: string;

  @Column({ name: 'quantity_delta', type: 'numeric', precision: 14, scale: 3 })
  quantityDelta!: string;

  @Column({ name: 'resulting_quantity', type: 'numeric', precision: 14, scale: 3 })
  resultingQuantity!: string;

  @Column({ name: 'reference_type', type: 'text', nullable: true })
  referenceType!: string | null;

  @Column({ name: 'reference_id', type: 'uuid', nullable: true })
  referenceId!: string | null;

  @Column({ name: 'linked_movement_id', type: 'uuid', nullable: true })
  linkedMovementId!: string | null;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'idempotency_key_id', type: 'uuid', nullable: true })
  idempotencyKeyId!: string | null;

  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt!: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string | null;
}
