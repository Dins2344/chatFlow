import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { getRedisClient } from './config/redis.js';
import { initPgVector } from './config/pgvector.js';

async function bootstrap(): Promise<void> {
  console.log('🚀 Starting ChatFlow AI Server...\n');

  // Connect to databases
  await connectDatabase();
  getRedisClient();
  await initPgVector();

  // Start HTTP server
  app.listen(env.PORT, () => {
    console.log(`\n✅ Server running on http://localhost:${env.PORT}`);
    console.log(`   Environment: ${env.NODE_ENV}`);
    console.log(`   Health check: http://localhost:${env.PORT}/api/health\n`);
  });
}

bootstrap().catch((error) => {
  console.error('❌ Failed to start server:', error);
  process.exit(1);
});
