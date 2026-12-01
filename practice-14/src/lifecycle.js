export function createShutdown({ server, pool, logger, timeoutMs = 10000 } = {}) {
  let pending;
  return function shutdown(signal) {
    if (pending) {
      return pending;
    }
    pending = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        server.closeAllConnections?.();
        logger.error('shutdown_timeout', { signal });
        reject(new Error('Shutdown timeout'));
      }, timeoutMs);
      const close = async () => {
        try {
          await new Promise((done, fail) =>
            server.close((error) => (error ? fail(error) : done())),
          );
          await pool.end();
          logger.info('shutdown_complete', { signal });
          resolve();
        } catch {
          logger.error('shutdown_failed', { signal });
          reject(new Error('Shutdown failed'));
        } finally {
          clearTimeout(timer);
        }
      };
      void close();
    });
    return pending;
  };
}
