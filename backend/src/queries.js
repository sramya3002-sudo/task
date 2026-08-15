// Hand-written SQL query layer. Each function takes a `db` (node:sqlite
// DatabaseSync instance) so it can be reused against the real DB or a test DB.
// Uses positional `?` parameters throughout (node:sqlite's named-parameter
// binding requires a prefix character like $ or @ in the SQL *and* care about
// how those keys are quoted in JS objects, so plain positional params keep
// this layer simple and unambiguous).

export function getBoardWithColumnsAndTasks(db, boardId) {
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(boardId);
  if (!board) return null;

  const columns = db
    .prepare('SELECT * FROM columns WHERE board_id = ? ORDER BY position ASC, id ASC')
    .all(boardId);

  const tasksStmt = db.prepare(
    'SELECT * FROM tasks WHERE column_id = ? ORDER BY created_at DESC, id DESC'
  );

  return {
    ...board,
    columns: columns.map((col) => ({
      ...col,
      tasks: tasksStmt.all(col.id),
    })),
  };
}

export function createTask(db, { columnId, title, description, priority }) {
  const trimmedTitle = (title || '').trim();
  if (!trimmedTitle) {
    throw new Error('Title is required');
  }
  const stmt = db.prepare(
    `INSERT INTO tasks (column_id, title, description, priority)
     VALUES (?, ?, ?, ?)`
  );
  const info = stmt.run(columnId, trimmedTitle, description || null, priority || 'Medium');
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(Number(info.lastInsertRowid));
}

export function updateTask(db, taskId, { title, description, priority }) {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!existing) return null;

  if (title !== undefined && !title.trim()) {
    throw new Error('Title is required');
  }

  const next = {
    title: title !== undefined ? title.trim() : existing.title,
    description: description !== undefined ? description : existing.description,
    priority: priority !== undefined ? priority : existing.priority,
  };

  db.prepare(
    `UPDATE tasks SET title = ?, description = ?, priority = ?
     WHERE id = ?`
  ).run(next.title, next.description, next.priority, taskId);

  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
}

export function moveTask(db, taskId, newColumnId) {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!existing) return null;

  const column = db.prepare('SELECT * FROM columns WHERE id = ?').get(newColumnId);
  if (!column) {
    throw new Error('Target column does not exist');
  }

  db.prepare('UPDATE tasks SET column_id = ? WHERE id = ?').run(newColumnId, taskId);
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
}

export function deleteTask(db, taskId) {
  const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
  return Number(info.changes) > 0;
}

// --- The two "not just get-all-rows" queries the assignment asks for ---

// 1. Count of tasks per column on a board (a real GROUP BY + JOIN,
//    including columns that currently have zero tasks).
export function getTaskCountPerColumn(db, boardId) {
  return db
    .prepare(
      `SELECT c.id AS column_id, c.name AS column_name, COUNT(t.id) AS task_count
       FROM columns c
       LEFT JOIN tasks t ON t.column_id = c.id
       WHERE c.board_id = ?
       GROUP BY c.id, c.name
       ORDER BY c.position ASC, c.id ASC`
    )
    .all(boardId);
}

// 2. Tasks with a given priority on a board, newest first.
export function getTasksByPriority(db, boardId, priority) {
  return db
    .prepare(
      `SELECT t.*, c.name AS column_name
       FROM tasks t
       JOIN columns c ON c.id = t.column_id
       WHERE c.board_id = ? AND t.priority = ?
       ORDER BY t.created_at DESC, t.id DESC`
    )
    .all(boardId, priority);
}
