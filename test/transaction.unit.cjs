const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { BadRequestException } = require('@nestjs/common');
const {
  TransactionService,
} = require('../dist/module/transaction/transaction.service');

const userId = randomUUID();
const other = randomUUID();

for (const [type, recipient, expected] of [
  ['DEPOSIT', undefined, ['1000']],
  ['WITHDRAWAL', undefined, ['-1000']],
  ['TRANSFER', other, ['-1000', '1000']],
]) {
  test(
    type + ' creates signed entries and one matching Saga event',
    async () => {
      const events = [];
      const repo = {
        create: (data) => data,
        save: async (data) => ({ ...data, id: randomUUID() }),
      };
      const manager = {
        getRepository: () => repo,
        query: async (sql, args) => {
          assert.match(sql, /INSERT INTO saga_pending/i);
          events.push(args);
        },
      };
      const service = new TransactionService({
        manager: { transaction: (_, work) => work(manager) },
      });
      const rows = await service.create({
        userId,
        recipient,
        transactionType: type,
        amount: '1000',
      });
      assert.deepEqual(
        rows.map((row) => row.amount),
        expected,
      );
      assert.deepEqual(
        rows.map((row) => row.userId),
        recipient ? [userId, other] : [userId],
      );
      assert.equal(events.length, 1);
      const [key, json] = events[0];
      assert.equal(key, rows[0].id);
      assert.deepEqual(JSON.parse(json), {
        transactionId: key,
        transactionType: type,
        entries: rows.map(({ id, userId, amount }) => ({ id, userId, amount })),
      });
    },
  );
}

for (const [transactionType, recipient] of [
  ['TRANSFER', undefined],
  ['TRANSFER', userId.toUpperCase()],
  ['DEPOSIT', other],
]) {
  test(
    transactionType +
      ' rejects invalid recipient ' +
      (recipient === undefined
        ? 'missing'
        : transactionType === 'TRANSFER'
          ? 'self'
          : 'unexpected'),
    async () => {
      const service = new TransactionService({});
      await assert.rejects(
        service.create({ userId, recipient, transactionType, amount: '1000' }),
        BadRequestException,
      );
    },
  );
}
