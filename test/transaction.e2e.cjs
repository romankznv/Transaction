const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { default: db } = require('../dist/config/orm.datasource');
const {
  TransactionEntity,
} = require('../dist/module/transaction/transaction.entity');
const {
  TransactionService,
} = require('../dist/module/transaction/transaction.service');
const base =
  'http://127.0.0.1:' + process.env.HTTP_PORT + process.env.HTTP_PREFIX;

test('Swagger описывает take и skip как целые числа', async () => {
  const { paths } = await (await fetch(base + '/docs-json')).json();
  const { parameters } = paths[process.env.HTTP_PREFIX].get;
  for (const [name, value] of [
    ['take', 20],
    ['skip', 0],
  ]) {
    const { schema } = parameters.find((param) => param.name === name);
    assert.equal(schema.type, 'integer');
    assert.equal(schema.default, value);
  }
});

test('Журнал операций и откат при ошибке зачисления', async (t) => {
  const users = process.env.ACCOUNT_URL + '/user';
  assert.equal(new URL(users).hostname, '127.0.0.1');
  async function createProfile() {
    const res = await fetch(users, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login: 'tx-' + randomUUID().slice(0, 14),
        password: randomUUID(),
        firstName: 'Тест',
        lastName: 'Баланс',
        phone: String(
          require('node:crypto').randomInt(1000000000, 10000000000),
        ),
      }),
    });
    assert.equal(res.status, 201);
    const { userId } = await res.json();
    t.after(async () =>
      assert.equal(
        (await fetch(users + '/' + userId, { method: 'DELETE' })).status,
        204,
      ),
    );
    return userId;
  }
  const userId = await createProfile(),
    recipient = await createProfile();
  const balance = async (id) =>
    (await (await fetch(users + '/' + id)).json()).balance;
  const send = (data) =>
    fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, amount: '10000', ...data }),
    });
  assert.equal((await fetch(base + '/docs')).status, 200);
  await db.initialize();
  try {
    const repo = db.getRepository(TransactionEntity);
    const service = new TransactionService(repo);
    // Искусственная ошибка UUID на второй вставке в обход HTTP-валидации.
    await assert.rejects(
      service.create({
        userId,
        recipient: 'invalid',
        transactionType: 'TRANSFER',
        amount: '10000',
      }),
      (e) => e.driverError?.code === '22P02',
    );
    assert.equal(await repo.countBy({ userId }), 0);
    for (const data of [
      { transactionType: 'TRANSFER' },
      { transactionType: 'TRANSFER', recipient: userId },
      { transactionType: 'DEPOSIT', amount: '-5' },
      { transactionType: 'DEPOSIT', amount: '0' },
    ]) {
      assert.equal((await send(data)).status, 400);
    }
    async function waitForStatus(entries, status) {
      for (const row of entries) {
        assert.equal(row.status, 'IN_PROGRESS');
        const deadline = Date.now() + 20000;
        let item;
        do {
          await new Promise((resolve) => setTimeout(resolve, 150));
          const response = await fetch(base + '/' + row.id);
          assert.equal(response.status, 200);
          item = await response.json();
        } while (item.status === 'IN_PROGRESS' && Date.now() < deadline);
        assert.equal(item.status, status);
        assert.equal(item.amount, row.amount);
        assert.equal(
          item.reason,
          status === 'FAILED' ? 'Недостаточно средств' : null,
        );
      }
    }
    for (const data of [
      { transactionType: 'WITHDRAWAL' },
      { transactionType: 'TRANSFER', recipient },
    ]) {
      const response = await send(data);
      assert.equal(response.status, 201);
      await waitForStatus(await response.json(), 'FAILED');
    }
    assert.equal(await balance(recipient), '0');
    assert.equal(await balance(userId), '0');
    assert.equal(await repo.countBy({ userId, status: 'FAILED' }), 2);
    for (const [transactionType, expected] of [
      ['DEPOSIT', ['20000']],
      ['WITHDRAWAL', ['-10000']],
      ['TRANSFER', ['-10000', '10000']],
    ]) {
      const res = await send({
        transactionType,
        amount: transactionType === 'DEPOSIT' ? '20000' : '10000',
        ...(transactionType === 'TRANSFER' ? { recipient } : {}),
      });
      assert.equal(res.status, 201);
      const entries = await res.json();
      assert.deepEqual(
        entries.map((row) => row.amount),
        expected,
      );
      if (entries.length === 2) assert.equal(entries[1].userId, recipient);
      await waitForStatus(entries, 'COMPLETED');
      if (transactionType === 'DEPOSIT') {
        const { Kafka, Partitioners } = require('kafkajs');
        const producer = new Kafka({
          brokers: process.env.KAFKA_CLIENT_BROKERS.split(','),
        }).producer({ createPartitioner: Partitioners.DefaultPartitioner });
        await producer.connect();
        try {
          const transactionId = entries[0].id;
          const value = JSON.stringify({
            transactionId,
            transactionType,
            entries: entries.map(({ id, userId, amount }) => ({
              id,
              userId,
              amount,
            })),
          });
          await producer.send({
            topic: 'TransactionSaved',
            messages: [{ key: transactionId, value }],
          });
        } finally {
          await producer.disconnect();
        }
      }
    }
    assert.equal(await balance(userId), '0');
    assert.equal(await balance(recipient), '10000');
    const page = await (
      await fetch(base + '?userIds=' + userId + '&take=1')
    ).json();
    assert.equal(page.total, 5);
    assert.equal(page.items.length, 1);
    assert.equal((await fetch(base + '/' + randomUUID())).status, 404);
  } finally {
    try {
      await db
        .getRepository(TransactionEntity)
        .delete([{ userId }, { userId: recipient }]);
    } finally {
      await db.destroy();
    }
  }
});
