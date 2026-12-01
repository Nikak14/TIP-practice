import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createLogger, requestLogger } from '../../src/logger.js';
import { startServer, request } from '../support/http.js';
test('logger пишет одну JSON-запись с обязательными полями', () => {
  const output = [];
  const logger = createLogger({
    output: (s) => output.push(s),
    clock: () => '2026-12-01T12:00:00Z',
  });
  logger.info('startup', { port: 5505 });
  assert.equal(output.length, 1);
  assert.ok(output[0].endsWith('\n'));
  assert.deepEqual(JSON.parse(output[0]), {
    port: 5505,
    timestamp: '2026-12-01T12:00:00Z',
    level: 'info',
    event: 'startup',
  });
  assert.throws(() => createLogger({ level: 'unknown' }), /level/);
});
test('logger отбрасывает события ниже настроенного уровня', () => {
  const output = [];
  const logger = createLogger({ level: 'warn', output: (s) => output.push(JSON.parse(s)) });
  logger.debug('a');
  logger.info('b');
  logger.warn('c');
  logger.error('d');
  assert.deepEqual(
    output.map((x) => x.event),
    ['c', 'd'],
  );
});
test('logger скрывает password, authorization, cookie и connectionString', () => {
  const output = [];
  const fields = {
    PASSWORD: 'secret',
    nested: { Authorization: 'token', cookie: 'value', connectionString: 'url' },
    array: [{ password: 'hidden' }],
  };
  const logger = createLogger({ output: (s) => output.push(s) });
  logger.info('redact', fields);
  const r = JSON.parse(output[0]);
  assert.equal(r.PASSWORD, '[REDACTED]');
  assert.equal(r.array[0].password, '[REDACTED]');
  assert.deepEqual(r.nested, {
    Authorization: '[REDACTED]',
    cookie: '[REDACTED]',
    connectionString: '[REDACTED]',
  });
  assert.equal(fields.PASSWORD, 'secret');
  const cycle = {};
  cycle.self = cycle;
  logger.info('cycle', cycle);
  assert.equal(JSON.parse(output[1]).self, '[CIRCULAR]');
});
test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', async () => {
  const records = [];
  const app = express();
  let now = 10;
  app.use(
    requestLogger({
      logger: { info: (event, fields) => records.push({ event, ...fields }) },
      createRequestId: () => 'test-id',
      clock: () => now++,
    }),
  );
  const router = express.Router();
  router.get('/check', (req, res) => res.status(201).json({ ok: true }));
  app.use('/api', router);
  const api = await startServer(app);
  try {
    const r = await request(api.origin, '/api/check?private=secret');
    assert.equal(r.response.headers.get('x-request-id'), 'test-id');
    assert.deepEqual(records, [
      {
        event: 'http_request',
        requestId: 'test-id',
        method: 'GET',
        path: '/api/check',
        status: 201,
        durationMs: 1,
      },
    ]);
  } finally {
    await api.close();
  }
});
