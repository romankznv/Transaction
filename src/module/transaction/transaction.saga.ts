import { isUUID } from 'class-validator';
import { In } from 'typeorm';
import { TransactionEntity } from './transaction.entity';
import { Kafka, Partitioners, logLevel } from 'kafkajs';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class TransactionSaga implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly db: DataSource) {}
  private readonly kafka = new Kafka({
    clientId: process.env.KAFKA_CLIENT_ID!,
    brokers: process.env.KAFKA_CLIENT_BROKERS!.split(','),
    logLevel: logLevel.ERROR,
  });
  private readonly producer = this.kafka.producer({
    createPartitioner: Partitioners.DefaultPartitioner,
  });
  private readonly consumer = this.kafka.consumer({
    groupId: process.env.KAFKA_CONSUMER_GROUP_ID!,
  });
  private readonly log = new Logger('TransactionSaga');
  async onModuleInit() {
    if (process.env.JEST_WORKER_ID) return;
    await this.producer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: 'BalanceChanged',
      fromBeginning: true,
    });
    await this.consumer.run({
      eachMessage: async ({ message }) => {
        if (!message.value) return;
        let event;
        try {
          event = JSON.parse(message.value.toString());
        } catch {
          this.log.warn('Некорректный JSON');
          return;
        }
        if (
          !event?.transactionId ||
          event.transactionId !== message.key?.toString()
        )
          return;
        await this.handle(event);
      },
    });
    void this.flush();
  }
  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.consumer.disconnect();
    await this.producer.disconnect();
  }

  private stopped = false;
  private timer?: NodeJS.Timeout;
  // Запись остаётся в очереди до подтверждения Account.
  private async flush() {
    try {
      const pending = await this.db.query(
        "SELECT id,payload FROM saga_pending WHERE sent_at IS NULL OR sent_at < now()-interval '10 seconds' ORDER BY seq LIMIT 100",
      );
      if (pending.length) {
        await this.producer.send({
          topic: 'TransactionSaved',
          messages: pending.map(
            ({ id, payload }: { id: string; payload: object }) => ({
              key: id,
              value: JSON.stringify(payload),
            }),
          ),
        });
        await this.db.query(
          'UPDATE saga_pending SET sent_at=now() WHERE id=ANY($1::uuid[])',
          [pending.map((p: { id: string }) => p.id)],
        );
      }
    } catch (e) {
      this.log.error(e);
    } finally {
      if (!this.stopped) this.timer = setTimeout(() => void this.flush(), 500);
    }
  }
  async handle({
    transactionId,
    status,
    reason,
  }: {
    transactionId: string;
    status: 'COMPLETED' | 'FAILED';
    reason?: string;
  }) {
    if (
      !isUUID(transactionId, '4') ||
      !['COMPLETED', 'FAILED'].includes(status)
    )
      return;
    await this.db.transaction(async (manager) => {
      const [pending] = await manager.query(
        'SELECT payload FROM saga_pending WHERE id=$1 FOR UPDATE',
        [transactionId],
      );
      if (!pending) return;
      const ids: string[] = pending.payload.entries.map(
        (entry: { id: string }) => entry.id,
      );
      await manager.update(
        TransactionEntity,
        { id: In(ids), status: 'IN_PROGRESS' },
        {
          status,
          reason: status === 'FAILED' ? (reason ?? 'Отказ Account') : null,
        },
      );
      await manager.query('DELETE FROM saga_pending WHERE id=$1', [
        transactionId,
      ]);
    });
  }
}
