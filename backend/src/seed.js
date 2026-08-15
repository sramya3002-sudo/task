// Wipes and repopulates the database with one demo board so a fresh
// checkout isn't empty. Run with: npm run seed

import { createDb } from './db.js';

const db = createDb();

db.exec('BEGIN');
try {
  db.exec('DELETE FROM tasks; DELETE FROM columns; DELETE FROM boards;');
  // Reset autoincrement counters so ids are predictable across seeds.
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('tasks','columns','boards');");

  const boardId = Number(
    db.prepare('INSERT INTO boards (name) VALUES (?)').run('TaskFlow Demo Board').lastInsertRowid
  );

  const insertColumn = db.prepare(
    'INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)'
  );
  const todoId = Number(insertColumn.run(boardId, 'To Do', 0).lastInsertRowid);
  const inProgressId = Number(insertColumn.run(boardId, 'In Progress', 1).lastInsertRowid);
  const doneId = Number(insertColumn.run(boardId, 'Done', 2).lastInsertRowid);

  const insertTask = db.prepare(
    `INSERT INTO tasks (column_id, title, description, priority, created_at)
     VALUES (?, ?, ?, ?, ?)`
  );

  const tasks = [
    { columnId: todoId, title: 'Set up project repo', description: 'Init frontend + backend folders', priority: 'Medium', createdAt: '2026-08-10 09:00:00' },
    { columnId: todoId, title: 'Design the board schema', description: 'Boards -> Columns -> Tasks', priority: 'High', createdAt: '2026-08-11 10:00:00' },
    { columnId: todoId, title: 'Write README', description: null, priority: 'Low', createdAt: '2026-08-12 11:00:00' },
    { columnId: inProgressId, title: 'Build task CRUD API', description: 'Create/edit/delete/move endpoints', priority: 'High', createdAt: '2026-08-12 14:00:00' },
    { columnId: inProgressId, title: 'Wire up drag-and-drop', description: 'Or a dropdown if time is short', priority: 'Medium', createdAt: '2026-08-13 15:00:00' },
    { columnId: doneId, title: 'Pick a tech stack', description: 'React + Express + SQLite', priority: 'Medium', createdAt: '2026-08-09 08:00:00' },
    { columnId: doneId, title: 'Sketch the data model', description: null, priority: 'Low', createdAt: '2026-08-09 09:30:00' },
  ];

  for (const t of tasks) {
    insertTask.run(t.columnId, t.title, t.description, t.priority, t.createdAt);
  }

  db.exec('COMMIT');
  console.log('Seeded database with demo board, columns, and tasks.');
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
} finally {
  db.close();
}
