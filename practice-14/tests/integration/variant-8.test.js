import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { readConfig } from '../../src/config.js';
import { createFakeStore } from '../support/fake-store.js';
import { startServer, request } from '../support/http.js';
test('Вариант 8: конфигурационный предел JSON возвращает 413 без записи в store', async () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://test', JSON_BODY_LIMIT_BYTES: '128' });
  const store = createFakeStore();
  const api = await startServer(createApp({ store, ...config }));
  try {
    const before = await store.listTasks();
    const r = await request(api.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'x'.repeat(150), priority: 'low', categoryId: 1 }),
    });
    assert.equal(r.response.status, 413);
    assert.equal(r.body.error.code, 'PAYLOAD_TOO_LARGE');
    assert.deepEqual(await store.listTasks(), before);
  } finally {
    await api.close();
  }
});
