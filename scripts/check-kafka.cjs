const { Kafka, logLevel, Partitioners } = require('kafkajs');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { EventEmitter } = require('node:events');

process.loadEnvFile();
const brokers = process.env.KAFKA_CLIENT_BROKERS.split(',');
if (brokers.join() !== '127.0.0.1:29092')
  throw Error('Тест только для локального стенда');
const kafka = new Kafka({
  brokers,
  clientId: 'lab-check',
  logLevel: logLevel.ERROR,
});
const admin = kafka.admin();
const producer = kafka.producer({
  createPartitioner: Partitioners.DefaultPartitioner,
});
const consumer = kafka.consumer({ groupId: 'lab-check-consumer' });
const topic = 'LabCheck';

async function check() {
  await admin.connect();
  await admin.createTopics({
    waitForLeaders: true,
    topics: ['TransactionSaved', 'BalanceChanged', topic].map((name) => ({
      topic: name,
      numPartitions: 1,
      replicationFactor: 1,
      configEntries:
        name === topic ? [{ name: 'retention.ms', value: '3600000' }] : [],
    })),
  });
  const value = randomUUID();
  await Promise.all([producer.connect(), consumer.connect()]);
  await consumer.subscribe({ topic, fromBeginning: true });
  const events = new EventEmitter();
  await consumer.run({
    eachMessage: async ({ message }) => {
      if (message.value.toString() === value) events.emit('received');
    },
  });
  await Promise.all([
    once(events, 'received', { signal: AbortSignal.timeout(15000) }),
    producer.send({ topic, messages: [{ value }] }),
  ]);
  console.log('LabCheck: сообщение отправлено и получено');
  console.log(await admin.listTopics());
}

check()
  .finally(async () => {
    await Promise.all([
      consumer.disconnect(),
      producer.disconnect(),
      admin.disconnect(),
    ]);
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
