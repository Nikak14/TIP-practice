import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createPostgresStore } from './store.js';
import { createLogger } from './logger.js';
import { createShutdown } from './lifecycle.js';
let pool;
let logger = createLogger();
try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString);
  const store = createPostgresStore(pool);
  if (!(await store.ping())) {
    throw new Error('Database not ready');
  }
  const server = createApp({ store, logger, ...config }).listen(config.port, config.host, () => {
    logger.info('server_started', {
      host: config.host,
      port: config.port,
      version: config.releaseVersion,
    });
  });
  const shutdown = createShutdown({ server, pool, logger });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown(signal)
        .then(() => {
          process.exitCode = 0;
        })
        .catch(() => {
          process.exitCode = 1;
          process.exit(1);
        });
    });
  }
  server.on('error', async () => {
    logger.error('listen_failed');
    await pool.end();
    process.exitCode = 1;
  });
} catch {
  logger.error('startup_failed');
  if (pool) {
    await pool.end().catch(() => {});
  }
  process.exitCode = 1;
}
