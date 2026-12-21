import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, type FindOptionsWhere } from 'typeorm';
import { TransactionEntity, TransactionType } from './transaction.entity';
import { CreateTransactionDto, FilterDto } from './transaction.dto';

@Injectable()
export class TransactionService {
  constructor(
    @InjectRepository(TransactionEntity)
    private readonly entries: Repository<TransactionEntity>,
  ) {}

  async create({
    userId,
    transactionType: type,
    amount,
    recipient,
  }: CreateTransactionDto) {
    const transfer = type === TransactionType.TRANSFER;
    if (
      transfer &&
      (!recipient || recipient.toLowerCase() === userId.toLowerCase())
    )
      throw new BadRequestException('Укажи другого получателя');
    if (!transfer && recipient !== undefined)
      throw new BadRequestException('Получатель нужен только для перевода');
    return this.entries.manager.transaction(
      'READ COMMITTED',
      async (manager) => {
        const repo = manager.getRepository(TransactionEntity);
        const signed = type === TransactionType.DEPOSIT ? amount : '-' + amount;
        const rows = [
          await repo.save(repo.create({ userId, type, amount: signed })),
        ];
        if (transfer && recipient)
          rows.push(
            await repo.save(repo.create({ userId: recipient, type, amount })),
          );
        const transactionId = rows[0].id;
        const payload = {
          transactionId,
          transactionType: type,
          entries: rows.map(({ id, userId, amount }) => ({
            id,
            userId,
            amount,
          })),
        };
        await manager.query(
          'INSERT INTO saga_pending(id,payload) VALUES ($1,$2)',
          [transactionId, JSON.stringify(payload)],
        );
        return rows;
      },
    );
  }

  async get(id: string) {
    const item = await this.entries.findOneBy({ id });
    if (!item) throw new NotFoundException('Операция не найдена');
    return item;
  }

  async list({
    userIds,
    ids,
    amounts,
    transactionType,
    take,
    skip,
  }: FilterDto) {
    const where: FindOptionsWhere<TransactionEntity> = {};
    if (userIds) where.userId = In(userIds);
    if (ids) where.id = In(ids);
    if (amounts) where.amount = In(amounts);
    if (transactionType) where.type = transactionType;
    const [items, total] = await this.entries.findAndCount({
      where,
      take,
      skip,
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return { items, total };
  }
}
