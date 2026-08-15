# TaskFlow

A small task board (Trello-style) built for the TaskFlow take-home assignment.

- **Frontend:** React (JS) + Vite
- **Backend:** Node.js + Express
- **Database:** SQLite, via Node's built-in `node:sqlite` module (no native compilation / build tools required — see note below)

## 1. Project structure

```
taskflow/
├── backend/
│   ├── db/
│   │   ├── schema.sql        # CREATE TABLE statements (boards, columns, tasks)
│   │   └── taskflow.db       # created on first run / seed, not committed
│   ├── src/
│   │   ├── db.js             # opens the SQLite connection, applies schema.sql
│   │   ├── queries.js        # all hand-written SQL (the two required queries live here)
│   │   ├── routes.js         # Express routes
│   │   ├── server.js         # app entrypoint
│   │   └── seed.js           # wipes + repopulates demo data
│   └── tests/
│       └── tasks.test.js     # backend tests (node's built-in test runner)
└── frontend/
    └── src/
        ├── api.js            # fetch wrapper, one place all API errors are normalized
        ├── App.jsx            # board state, filtering, error banner
        └── components/
            ├── Column.jsx
            ├── TaskCard.jsx
            └── TaskModal.jsx  # create/edit form with client + server validation
```

## 2. Running it locally (from a fresh clone)

Requires **Node.js 22.5+** (developed and tested on Node 22 and Node 24.12.0).

> **Why Node 22.5+:** the backend uses Node's built-in `node:sqlite` module instead of the popular `better-sqlite3` package. `better-sqlite3` is a native addon — on Windows in particular it needs Visual Studio Build Tools (the "Desktop development with C++" workload) installed to compile from source if a prebuilt binary isn't published yet for your exact Node version, which is exactly the kind of setup friction a 3-day take-home shouldn't require. `node:sqlite` ships inside Node itself (release candidate as of Node 24, no flag needed), so `npm install` never touches a C++ compiler. The trade-off: Node prints an `ExperimentalWarning: SQLite is an experimental feature` line on startup — that's expected and harmless, not a bug.

**Terminal 1 — backend:**
```bash
cd backend
npm install
npm run seed     # creates db/taskflow.db and fills it with a demo board
npm run dev       # http://localhost:4000
```

**Terminal 2 — frontend:**
```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```

Open `http://localhost:5173`. The Vite dev server proxies `/api/*` to `http://localhost:4000` (see `frontend/vite.config.js`), so no CORS setup is needed in dev.

To run the backend tests:
```bash
cd backend
npm test
```

## 3. Database schema

See `backend/db/schema.sql` for the authoritative version. Summary:

```sql
CREATE TABLE boards (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE columns (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  board_id   INTEGER NOT NULL,
  name       TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
);

CREATE TABLE tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  column_id   INTEGER NOT NULL,
  title       TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT,
  priority    TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (column_id) REFERENCES columns(id) ON DELETE CASCADE
);
```

Empty-title tasks are rejected in two places: the `CHECK` constraint above (DB-level, last line of defense) and `queries.createTask` / `queries.updateTask` (application-level, so the API returns a clean `400` instead of a raw SQLite error).

### The two non-trivial queries (`backend/src/queries.js`)

**Tasks per column** (`getTaskCountPerColumn`) — `GROUP BY` with a `LEFT JOIN` so columns with zero tasks still show up with `task_count: 0`:
```sql
SELECT c.id AS column_id, c.name AS column_name, COUNT(t.id) AS task_count
FROM columns c
LEFT JOIN tasks t ON t.column_id = c.id
WHERE c.board_id = ?
GROUP BY c.id, c.name
ORDER BY c.position ASC, c.id ASC
```
Exposed at `GET /api/boards/:boardId/task-counts`.

**Tasks by priority, newest first** (`getTasksByPriority`):
```sql
SELECT t.*, c.name AS column_name
FROM tasks t
JOIN columns c ON c.id = t.column_id
WHERE c.board_id = ? AND t.priority = ?
ORDER BY t.created_at DESC, t.id DESC
```
Exposed at `GET /api/boards/:boardId/tasks-by-priority?priority=High`.

(Both are queried directly against SQLite — nothing is fetched-all-then-filtered-in-JS.)

## 4. Assumptions / decisions

- **Single board, hardcoded ID.** The assignment describes one board per team and explicitly puts multi-team/user accounts out of scope, so the frontend just points at board `1` (seeded by `npm run seed`) instead of building a board picker.
- **Move via dropdown, not drag-and-drop, for the core requirement** — but I implemented drag-and-drop too (native HTML5 DnD, no extra library) since I had time left over, matching the listed stretch goal. The dropdown stays as the accessible/no-JS-drag fallback and both call the same `PATCH /api/tasks/:id/move` endpoint.
- **Search box** was built as the other stretch-adjacent nice-to-have (filters client-side on already-fetched board data, since the whole board is small and already in memory).
- **`created_at` is a plain `TEXT` (`datetime('now')`, UTC)** rather than a `DATETIME`/Unix timestamp — SQLite has no native date type, and `TEXT` in ISO-ish format sorts correctly with plain `ORDER BY`, which is all this app needs.
- **No auth, no board picker UI, no real-time sync** — explicitly out of scope per the brief.
- **Priority defaults to `Medium`** if omitted when creating a task, since the brief marks priority as optional on create but the DB needs *some* value.

## 5. What I'd add with more time

- A dedicated "task count per column" chip in each column header wired to the `/task-counts` endpoint (right now the column header count is computed client-side from the already-fetched board, which is equivalent for this data size but doesn't exercise the dedicated endpoint from the UI).
- Optimistic UI for create/edit/delete (move is already optimistic) — right now those three wait on the round-trip before closing the modal / removing the card.
- A proper migrations tool (e.g. `node-sqlite-migrate` or Drizzle) instead of a single `schema.sql` applied with `CREATE TABLE IF NOT EXISTS`, so schema changes after the first run are handled cleanly.
- Deploying it (Render for the backend + a static host for the frontend) so there's a live link, per the note in the brief — didn't get to this in the time box.

## 6. Time spent

Roughly 3–4 hours across data modeling, the API + tests, and the frontend.

## 7. Something I found interesting

Node shipped a built-in SQLite driver (`node:sqlite`, `DatabaseSync`) straight into the runtime, no dependency install at all. It's fully synchronous (no promises/callbacks) because SQLite itself is a single-file, single-process embedded engine with no network round-trip to await — so wrapping it in `async`/`await` would just be theater. It made `queries.js` noticeably simpler to write and test than the async-everywhere style I default to with Postgres clients, and it sidestepped the classic "works on my machine but not my teammate's Windows box" native-build problem entirely.
