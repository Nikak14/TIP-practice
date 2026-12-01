import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { startServer, request } from '../support/http.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';

test('CRUD работает на отдельной учебной базе PostgreSQL', async () => {
  const connectionString = process.env.DATABASE_URL?.trim();
  assert.ok(connectionString, 'Для test:db требуется локальный DATABASE_URL.');

  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  try {
    assert.equal(await store.ping(), true);
    await store.reset();
    assert.equal((await store.listTasks()).length, 12);

    const created = await store.createTask({
      title: 'Проверка качества',
      priority: 'high',
      categoryId: 2,
    });
    assert.ok(created.id > 34);
    assert.deepEqual(await store.getTask(created.id), created);

    const updated = await store.updateTask(created.id, { completed: true });
    assert.equal(updated.completed, true);
    assert.equal(await store.deleteTask(created.id), true);
    assert.equal(await store.getTask(created.id), null);
  } finally {
    try {
      await store.reset();
    } finally {
      await pool.end();
    }
  }
});

test('КР5: реальный HTTP POST → SQL SELECT → PATCH → SQL SELECT → DELETE', async () => {
  const connectionString = process.env.DATABASE_URL?.trim();
  assert.ok(connectionString, 'Для test:db требуется локальный DATABASE_URL.');
  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  const api = await startServer(createApp({ store }));
  let id;
  try {
    const created = await request(api.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'HTTP и PostgreSQL', priority: 'high', categoryId: 2 }),
    });
    assert.equal(created.response.status, 201);
    id = created.body.data.id;
    const saved = await pool.query('SELECT title, completed FROM public.tasks WHERE id=$1', [id]);
    assert.deepEqual(saved.rows, [{ title: 'HTTP и PostgreSQL', completed: false }]);
    const updated = await request(api.origin, '/api/tasks/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(
      (await pool.query('SELECT completed FROM public.tasks WHERE id=$1', [id])).rows[0].completed,
      true,
    );
    assert.equal(
      (await request(api.origin, '/api/tasks/' + id, { method: 'DELETE' })).response.status,
      204,
    );
    assert.equal((await pool.query('SELECT id FROM public.tasks WHERE id=$1', [id])).rowCount, 0);
  } finally {
    try {
      await api.close();
      if (id) {
        await pool.query('DELETE FROM public.tasks WHERE id=$1', [id]);
      }
    } finally {
      await pool.end();
    }
  }
});
