import { defineConfig } from 'prisma/config';
import { config } from 'dotenv';

config({ path: '../../.env' });
process.env.DATABASE_URL ??= 'postgresql://medigo:medigo_dev_only@localhost:5432/medigo?schema=public';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { seed: 'ts-node prisma/seed.ts' },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
