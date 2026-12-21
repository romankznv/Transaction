import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

export enum TransactionType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  TRANSFER = 'TRANSFER',
}

@Entity('transaction')
export class TransactionEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @Column('uuid', { name: 'user_id' })
  userId!: string;

  @ApiProperty({ description: 'Сумма в копейках со знаком' })
  @Column('bigint')
  amount!: string;

  @ApiProperty({ enum: TransactionType })
  @Column('enum', { enum: TransactionType })
  type!: TransactionType;

  @ApiProperty({ enum: ['IN_PROGRESS', 'COMPLETED', 'FAILED'] })
  @Column('text', { default: 'IN_PROGRESS' })
  status!: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

  @ApiProperty({ type: String, nullable: true })
  @Column('text', { nullable: true })
  reason!: string | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
