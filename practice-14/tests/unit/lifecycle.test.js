import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';
const quiet = { info() {}, error() {} };
test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  const order = [];
  const shutdown = createShutdown({
    server: {
      close(done) {
        order.push('server');
        done();
      },
    },
    pool: {
      async end() {
        order.push('pool');
      },
    },
    logger: {
      ...quiet,
      info(event) {
        order.push(event);
      },
    },
  });
  await shutdown('SIGTERM');
  assert.deepEqual(order, ['server', 'pool', 'shutdown_complete']);
});
test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  let count = 0;
  const shutdown = createShutdown({
    server: {
      close(done) {
        count++;
        done();
      },
    },
    pool: { async end() {} },
    logger: quiet,
  });
  const first = shutdown('SIGINT');
  assert.equal(shutdown('SIGTERM'), first);
  await first;
  assert.equal(count, 1);
});
test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  let forced = false;
  const shutdown = createShutdown({
    server: {
      close() {},
      closeAllConnections() {
        forced = true;
      },
    },
    pool: { async end() {} },
    logger: quiet,
    timeoutMs: 15,
  });
  await assert.rejects(shutdown('SIGTERM'), /timeout/);
  assert.equal(forced, true);
  const failure = createShutdown({
    server: {
      close(done) {
        done(new Error('private'));
      },
    },
    pool: {},
    logger: quiet,
  });
  await assert.rejects(failure('SIGTERM'), /Shutdown failed/);
});
