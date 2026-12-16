import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { closeDatabase, createDatabase } from '@taali/database';

export const DATABASE = Symbol('DATABASE');

@Injectable()
class DatabaseShutdown implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly database: object) {}

  async onApplicationShutdown(): Promise<void> {
    await closeDatabase(this.database);
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DATABASE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => createDatabase(
        config.getOrThrow<string>('DATABASE_URL'),
      ),
    },
    DatabaseShutdown,
  ],
  exports: [DATABASE],
})
export class DatabaseModule {}
