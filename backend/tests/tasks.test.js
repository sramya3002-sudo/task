import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createDb } from '../src/db.js';
import * as queries from '../src/queries.js';

let db;
let dbPath;
let boardId, todoId, doneId;

before(() => {
  dbPath = path.join(os.tmpdir(), `taskflow-test-${Date.now()}.db`);
  db = createDb(dbPath);
});

after(() => {
  db.close();
  fs.rmSync(dbPath, { force: true });
});

beforeEach(() => {
  db.exec('DELETE FROM tasks; DELETE FROM columns; DELETE FROM boards;');

  boardId = db.prepare('INSERT INTO boards (name) VALUES (?)').run('Test Board').lastInsertRowid;
  todoId = db
    .prepare('INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)')
    .run(boardId, 'To Do', 0).lastInsertRowid;
  doneId = db
    .prepare('INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)')
    .run(boardId, 'Done', 1).lastInsertRowid;
});

test('creating a task with no title fails', () => {
  assert.throws(() => {
    queries.createTask(db, { columnId: todoId, title: '   ', priority: 'Low' });
  }, /Title is required/);

  // and the backend-level CHECK constraint is a second line of defense
  assert.throws(() => {
    db.prepare('INSERT INTO tasks (column_id, title) VALUES (?, ?)').run(todoId, '');
  });
});

test('moving a task updates its status/column correctly', () => {
  const task = queries.createTask(db, { columnId: todoId, title: 'Write tests', priority: 'High' });
  assert.equal(task.column_id, todoId);

  const moved = queries.moveTask(db, task.id, doneId);
  assert.equal(moved.column_id, doneId);

  const reloaded = db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id);
  assert.equal(reloaded.column_id, doneId);
});

test('getTaskCountPerColumn returns correct counts for seed-like data, including empty columns', () => {
  queries.createTask(db, { columnId: todoId, title: 'A', priority: 'Low' });
  queries.createTask(db, { columnId: todoId, title: 'B', priority: 'Medium' });
  // doneId has zero tasks - should still show up with count 0

  const counts = queries.getTaskCountPerColumn(db, boardId);
  const todoCount = counts.find((c) => c.column_id === todoId);
  const doneCount = counts.find((c) => c.column_id === doneId);

  assert.equal(todoCount.task_count, 2);
  assert.equal(doneCount.task_count, 0);
});

test('getTasksByPriority returns only matching-priority tasks, newest first', () => {
  const t1 = queries.createTask(db, { columnId: todoId, title: 'Old high', priority: 'High' });
  db.prepare('UPDATE tasks SET created_at = ? WHERE id = ?').run('2026-01-01 00:00:00', t1.id);

  const t2 = queries.createTask(db, { columnId: todoId, title: 'New high', priority: 'High' });
  db.prepare('UPDATE tasks SET created_at = ? WHERE id = ?').run('2026-06-01 00:00:00', t2.id);

  queries.createTask(db, { columnId: todoId, title: 'Low priority task', priority: 'Low' });

  const results = queries.getTasksByPriority(db, boardId, 'High');
  assert.equal(results.length, 2);
  assert.equal(results[0].title, 'New high');
  assert.equal(results[1].title, 'Old high');
});

test('updateTask rejects an empty title on edit', () => {
  const task = queries.createTask(db, { columnId: todoId, title: 'Editable', priority: 'Low' });
  assert.throws(() => {
    queries.updateTask(db, task.id, { title: '   ' });
  }, /Title is required/);
});

test('deleteTask removes the task', () => {
  const task = queries.createTask(db, { columnId: todoId, title: 'Delete me', priority: 'Low' });
  const ok = queries.deleteTask(db, task.id);
  assert.equal(ok, true);
  const gone = db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id);
  assert.equal(gone, undefined);
});
