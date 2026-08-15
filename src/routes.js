import { Router } from 'express';
import * as queries from './queries.js';

export function createRouter(db) {
  const router = Router();

  // GET /api/boards/:boardId  -> full board with columns + tasks
  router.get('/boards/:boardId', (req, res) => {
    const board = queries.getBoardWithColumnsAndTasks(db, Number(req.params.boardId));
    if (!board) return res.status(404).json({ error: 'Board not found' });
    res.json(board);
  });

  // GET /api/boards/:boardId/task-counts -> tasks per column
  router.get('/boards/:boardId/task-counts', (req, res) => {
    const counts = queries.getTaskCountPerColumn(db, Number(req.params.boardId));
    res.json(counts);
  });

  // GET /api/boards/:boardId/tasks-by-priority?priority=High
  router.get('/boards/:boardId/tasks-by-priority', (req, res) => {
    const { priority } = req.query;
    if (!['Low', 'Medium', 'High'].includes(priority)) {
      return res.status(400).json({ error: 'priority must be one of Low, Medium, High' });
    }
    const tasks = queries.getTasksByPriority(db, Number(req.params.boardId), priority);
    res.json(tasks);
  });

  // POST /api/tasks -> create
  router.post('/tasks', (req, res) => {
    const { columnId, title, description, priority } = req.body;
    if (!columnId) return res.status(400).json({ error: 'columnId is required' });
    try {
      const task = queries.createTask(db, { columnId, title, description, priority });
      res.status(201).json(task);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // PATCH /api/tasks/:id -> edit title/description/priority
  router.patch('/tasks/:id', (req, res) => {
    const { title, description, priority } = req.body;
    try {
      const task = queries.updateTask(db, Number(req.params.id), { title, description, priority });
      if (!task) return res.status(404).json({ error: 'Task not found' });
      res.json(task);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // PATCH /api/tasks/:id/move -> move to another column
  router.patch('/tasks/:id/move', (req, res) => {
    const { columnId } = req.body;
    if (!columnId) return res.status(400).json({ error: 'columnId is required' });
    try {
      const task = queries.moveTask(db, Number(req.params.id), Number(columnId));
      if (!task) return res.status(404).json({ error: 'Task not found' });
      res.json(task);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // DELETE /api/tasks/:id
  router.delete('/tasks/:id', (req, res) => {
    const ok = queries.deleteTask(db, Number(req.params.id));
    if (!ok) return res.status(404).json({ error: 'Task not found' });
    res.status(204).end();
  });

  return router;
}
