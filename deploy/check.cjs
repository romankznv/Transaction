const assert = require('node:assert/strict');
const { randomUUID, randomInt } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const users = 'http://account:9000/api/account/user';
const tx = 'http://transaction:9002/api/transaction';
async function request(url, data, expected = 200) {
  const options = data
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }
    : {};
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, expected, url + ' HTTP ' + response.status);
  return response.json();
}
async function check() {
  const credentials = {
    login: 'demo-' + randomUUID().slice(0, 12),
    password: randomUUID(),
  };
  const { userId } = await request(
    users,
    {
      ...credentials,
      firstName: 'Тест',
      lastName: 'Проверка',
      phone: String(randomInt(1000000000, 10000000000)),
    },
    201,
  );
  console.log('Account OK:', userId);
  const tokens = await request('http://auth:9001/api/auth/login', credentials);
  assert.ok(tokens.access && tokens.refresh);
  console.log('Auth OK');
  for (const [transactionType, amount, expected] of [
    ['DEPOSIT', '1000', 'COMPLETED'],
    ['WITHDRAWAL', '2000', 'FAILED'],
  ]) {
    const [entry] = await request(tx, { userId, transactionType, amount }, 201);
    assert.equal(entry.status, 'IN_PROGRESS');
    let result = entry;
    for (let i = 0; i < 60 && result.status === 'IN_PROGRESS'; i++) {
      await delay(500);
      result = await request(tx + '/' + entry.id);
    }
    assert.equal(result.status, expected);
    if (expected === 'FAILED')
      assert.equal(result.reason, 'Недостаточно средств');
    const { balance } = await request(users + '/' + userId);
    assert.equal(balance, '1000');
    console.log(
      transactionType,
      result.status,
      result.reason ?? '',
      'balance:',
      balance,
    );
  }
  console.log('PASS');
}
check().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
