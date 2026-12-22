import { TransactionSaga } from './module/transaction/transaction.saga';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { options } from './config/orm.datasource';
import { TransactionEntity } from './module/transaction/transaction.entity';
import { TransactionService } from './module/transaction/transaction.service';
import { TransactionController } from './module/transaction/transaction.controller';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      ...options,
      migrationsRun: process.env.DB_MIGRATIONS_RUN !== 'false',
    }),
    TypeOrmModule.forFeature([TransactionEntity]),
  ],
  controllers: [TransactionController],
  providers: [TransactionService, TransactionSaga],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('query parser', 'extended');
  app.setGlobalPrefix(process.env.HTTP_PREFIX || '/api/transaction');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  const spec = new DocumentBuilder()
    .setTitle('Transaction')
    .setDescription(
      'Учебный журнал операций. Суммы задаются в копейках. Балансы изменяются через Account.',
    )
    .setVersion('1')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, spec), {
    useGlobalPrefix: true,
  });
  await app.listen(
    Number(process.env.HTTP_PORT || 9002),
    process.env.HTTP_HOST || '127.0.0.1',
  );
}
void bootstrap();
