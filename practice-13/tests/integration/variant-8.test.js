import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

test('Вариант 8: удаление после GET не превращает PATCH в успешный ответ', async () => {
  const store = createFakeStore();
  const update = store.updateTask;
  let calls = 0;
  store.updateTask = async (id, changes) => {
    calls++;
    await store.deleteTask(id);
    return update(id, changes);
  };
  const api = await startServer(createApp({ store }));
  try {
    const answer = await request(api.origin, '/api/tasks/4', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(calls, 1);
    assert.equal(answer.response.status, 404);
    assert.equal(answer.body.error.code, 'TASK_NOT_FOUND');
    assert.equal(await store.getTask(4), null);
  } finally {
    await api.close();
  }
});
