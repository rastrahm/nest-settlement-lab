import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

/**
 * Shared Postgres connection for the lab.
 * `TYPEORM_SYNC=true` is intentional for portfolio demos — not a production migration strategy.
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DATABASE_HOST', 'localhost'),
        port: Number(config.get<string>('DATABASE_PORT', '5432')),
        username: config.get<string>('DATABASE_USER', 'settlement'),
        password: config.get<string>('DATABASE_PASSWORD', 'settlement'),
        database: config.get<string>('DATABASE_NAME', 'settlement_lab'),
        autoLoadEntities: true,
        synchronize: config.get<string>('TYPEORM_SYNC', 'true') === 'true',
      }),
    }),
  ],
})
export class DatabaseModule {}
