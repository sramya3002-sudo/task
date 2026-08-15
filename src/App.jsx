import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import Column from './components/Column.jsx';
import TaskModal from './components/TaskModal.jsx';

const BOARD_ID = 1; // single-board app, per assignment scope

export default function App() {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [modalState, setModalState] = useState(null); // { mode: 'create'|'edit', columnId, task? }

  const loadBoard = useCallback(async () => {
    try {
      setError(null);
      const data = await api.getBoard(BOARD_ID);
      setBoard(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  async function handleCreate(columnId, values) {
    try {
      await api.createTask({ columnId, ...values });
      setModalState(null);
      await loadBoard();
    } catch (err) {
      throw err; // let the modal show the field-level error
    }
  }

  async function handleEdit(taskId, values) {
    try {
      await api.updateTask(taskId, values);
      setModalState(null);
      await loadBoard();
    } catch (err) {
      throw err;
    }
  }

  async function handleDelete(taskId) {
    try {
      await api.deleteTask(taskId);
      await loadBoard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMove(taskId, newColumnId) {
    // optimistic update so drag-and-drop / dropdown feel instant
    setBoard((prev) => {
      if (!prev) return prev;
      let movedTask = null;
      const columns = prev.columns.map((col) => {
        const stillHere = col.tasks.filter((t) => {
          if (t.id === taskId) {
            movedTask = t;
            return false;
          }
          return true;
        });
        return { ...col, tasks: stillHere };
      });
      if (movedTask) {
        movedTask = { ...movedTask, column_id: newColumnId };
        return {
          ...prev,
          columns: columns.map((col) =>
            col.id === newColumnId ? { ...col, tasks: [movedTask, ...col.tasks] } : col
          ),
        };
      }
      return prev;
    });

    try {
      await api.moveTask(taskId, newColumnId);
    } catch (err) {
      setError(err.message);
      loadBoard(); // roll back to server state on failure
    }
  }

  if (loading) {
    return (
      <div className="app-shell">
        <div className="loading-state">Loading board…</div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="app-shell">
        <div className="banner-error">
          <span>{error || 'Could not load the board.'}</span>
          <button className="btn-secondary" onClick={loadBoard}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const priorities = ['All', 'Low', 'Medium', 'High'];
  const search = searchText.trim().toLowerCase();

  const visibleColumns = board.columns.map((col) => ({
    ...col,
    tasks: col.tasks.filter((t) => {
      const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
      const matchesSearch = !search || t.title.toLowerCase().includes(search);
      return matchesPriority && matchesSearch;
    }),
  }));

  return (
    <div className="app-shell">
      <div className="app-header">
        <h1>
          TaskFlow
          <span className="board-name">{board.name}</span>
        </h1>
        <div className="toolbar">
          <input
            type="text"
            placeholder="Search by title…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            {priorities.map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All priorities' : p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="banner-error">
          <span>{error}</span>
          <button className="btn-secondary" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="board">
        {visibleColumns.map((col) => (
          <Column
            key={col.id}
            column={col}
            allColumns={board.columns}
            onAddTask={() => setModalState({ mode: 'create', columnId: col.id })}
            onEditTask={(task) => setModalState({ mode: 'edit', task })}
            onDeleteTask={handleDelete}
            onMoveTask={handleMove}
          />
        ))}
      </div>

      {modalState && (
        <TaskModal
          mode={modalState.mode}
          task={modalState.task}
          onCancel={() => setModalState(null)}
          onSubmit={(values) =>
            modalState.mode === 'create'
              ? handleCreate(modalState.columnId, values)
              : handleEdit(modalState.task.id, values)
          }
        />
      )}
    </div>
  );
}
