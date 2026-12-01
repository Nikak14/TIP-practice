import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createPool } from '../src/db.js';

const pool = createPool(process.env.DATABASE_URL);
const client = await pool.connect();
const marker = `КР5 ${randomUUID()}`;
try {
  await client.query('BEGIN');
  console.log('BEGIN');
  const inserted = await client.query(
    'INSERT INTO public.categories(name) VALUES ($1) RETURNING id',
    [marker],
  );
  console.log('Первая операция: категория создана внутри транзакции.');
  await client.query('INSERT INTO public.tasks(title, priority, category_id) VALUES ($1, $2, $3)', [
    'Проверка отката',
    'invalid-priority',
    inserted.rows[0].id,
  ]);
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  console.log(`Вторая операция: нарушение ограничения, SQLSTATE ${error.code}`);
  assert.equal(error.code, '23514');
  console.log('ROLLBACK');
} finally {
  client.release();
}
try {
  const result = await pool.query(
    'SELECT count(*)::int AS count FROM public.categories WHERE name = $1',
    [marker],
  );
  assert.equal(result.rows[0].count, 0);
  console.log('Категорий после отката: 0');
  console.log('PASS: первая операция также отменена, целостность БД сохранена.');
} finally {
  await pool.end();
}
