import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
} from '@nestjs/swagger';
import { TransactionService } from './transaction.service';
import { TransactionEntity } from './transaction.entity';
import { CreateTransactionDto, FilterDto } from './transaction.dto';

class PageDto {
  @ApiProperty({ type: [TransactionEntity] }) items!: TransactionEntity[];
  @ApiProperty() total!: number;
}

@Controller()
export class TransactionController {
  constructor(private readonly service: TransactionService) {}

  @Post()
  @ApiOperation({ summary: 'Записать пополнение, списание или перевод' })
  @ApiBody({
    type: CreateTransactionDto,
    examples: {
      deposit: {
        summary: 'Пополнение на 100 рублей',
        value: {
          userId: '22627706-37ed-4c34-9558-2db5d4157801',
          amount: '10000',
          transactionType: 'DEPOSIT',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description:
      'Операция принята. Проверьте итоговый статус и причину отказа через GET по UUID.',
    type: [TransactionEntity],
  })
  create(@Body() dto: CreateTransactionDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Получить журнал операций' })
  @ApiOkResponse({ type: PageDto })
  list(@Query() filter: FilterDto) {
    return this.service.list(filter);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Найти операцию по UUID' })
  @ApiOkResponse({ type: TransactionEntity })
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.service.get(id);
  }
}
