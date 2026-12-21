import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform, type TransformFnParams } from 'class-transformer';
import {
  IsUUID,
  IsEnum,
  IsOptional,
  Matches,
  IsInt,
  Min,
  Max,
  ValidateIf,
} from 'class-validator';
import { TransactionType } from './transaction.entity';

export class CreateTransactionDto {
  @ApiProperty({ example: '22627706-37ed-4c34-9558-2db5d4157801' })
  @IsUUID('4')
  userId!: string;

  @ApiProperty({
    example: '10000',
    description: 'Положительная сумма в копейках, строкой',
  })
  @Matches(/^[1-9][0-9]{0,17}$/)
  amount!: string;

  @ApiProperty({ enum: TransactionType, example: TransactionType.DEPOSIT })
  @IsEnum(TransactionType)
  transactionType!: TransactionType;

  @ApiPropertyOptional({
    description: 'UUID получателя, только для TRANSFER',
    format: 'uuid',
  })
  @ValidateIf(
    (o: CreateTransactionDto) =>
      o.transactionType === TransactionType.TRANSFER ||
      o.recipient !== undefined,
  )
  @IsUUID('4')
  recipient?: string;
}

function list({ value }: TransformFnParams) {
  return Array.isArray(value) ? value : [value];
}
export class FilterDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(list)
  @IsUUID('4', { each: true })
  ids?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(list)
  @IsUUID('4', { each: true })
  userIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(list)
  @Matches(/^-?[1-9][0-9]{0,17}$/, { each: true })
  amounts?: string[];

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional()
  @IsEnum(TransactionType)
  transactionType?: TransactionType;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take = 20;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    maximum: 2147483647,
    default: 0,
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  skip = 0;
}
