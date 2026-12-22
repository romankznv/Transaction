import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { TransactionEntity } from '../module/transaction/transaction.entity';

if (existsSync('.env')) process.loadEnvFile();
if (process.env.DB_DATABASE !== 'transaction-db')
  throw new Error('Проверь DB_DATABASE для Transaction');
export const options: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [TransactionEntity],
  synchronize: false,
  migrations: [__dirname + '/../module/database/migrations/*.js'],
  migrationsTableName: 'database_migrations',
};
export default new DataSource(options);
