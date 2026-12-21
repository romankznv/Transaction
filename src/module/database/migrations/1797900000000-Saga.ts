import { MigrationInterface, QueryRunner } from 'typeorm';
export class Saga1797900000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `ALTER TABLE "transaction" ADD status text NOT NULL DEFAULT 'COMPLETED' CHECK(status IN ('IN_PROGRESS','COMPLETED','FAILED')), ADD reason text`,
    );
    await q.query(
      `ALTER TABLE "transaction" ALTER COLUMN status SET DEFAULT 'IN_PROGRESS'`,
    );
    await q.query(
      `CREATE TABLE saga_pending (id uuid PRIMARY KEY REFERENCES "transaction"(id) ON DELETE CASCADE, payload jsonb NOT NULL, seq bigserial, sent_at timestamptz)`,
    );
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE saga_pending');
    await q.query(
      'ALTER TABLE "transaction" DROP COLUMN status, DROP COLUMN reason',
    );
  }
}
