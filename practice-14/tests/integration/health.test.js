import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { startServer, request } from '../support/http.js';
test('GET /health/live отвечает 200 без обращения к PostgreSQL', async () => {
  const store = new Proxy(
    {},
    {
      get() {
        throw new Error('DB must not be accessed');
      },
    },
  );
  const api = await startServer(createApp({ store }));
  try {
    const r = await request(api.origin, '/health/live');
    assert.equal(r.response.status, 200);
    assert.deepEqual(r.body, { status: 'ok' });
  } finally {
    await api.close();
  }
});
test('GET /health/ready отвечает 200 и сообщает версию при доступной базе', async () => {
  let calls = 0;
  const api = await startServer(
    createApp({
      store: {
        ping: async () => {
          calls++;
          return true;
        },
      },
      releaseVersion: '1.2.3',
    }),
  );
  try {
    const r = await request(api.origin, '/health/ready');
    assert.equal(r.response.status, 200);
    assert.equal(calls, 1);
    assert.deepEqual(r.body, { status: 'ready', version: '1.2.3' });
  } finally {
    await api.close();
  }
});
test('GET /health/ready отвечает 503 без внутренних деталей при отказе базы', async () => {
  for (const ping of [
    async () => {
      throw new Error('secret SQLSTATE password');
    },
    async () => false,
  ]) {
    const api = await startServer(createApp({ store: { ping } }));
    try {
      const r = await request(api.origin, '/health/ready');
      assert.equal(r.response.status, 503);
      assert.deepEqual(r.body, { status: 'not_ready', version: '1.0.0' });
    } finally {
      await api.close();
    }
  }
});
