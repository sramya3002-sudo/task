import { useState } from 'react';
import TaskCard from './TaskCard.jsx';

export default function Column({ column, allColumns, onAddTask, onEditTask, onDeleteTask, onMoveTask }) {
  const [dragOver, setDragOver] = useState(false);

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const taskId = Number(e.dataTransfer.getData('text/plain'));
    if (taskId) onMoveTask(taskId, column.id);
  }

  return (
    <div
      className={`column${dragOver ? ' drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="column-header">
        <h2>{column.name}</h2>
        <span className="column-count">{column.tasks.length}</span>
      </div>

      <div className="task-list">
        {column.tasks.length === 0 && <div className="empty-column">No tasks here.</div>}
        {column.tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            allColumns={allColumns}
            onEdit={() => onEditTask(task)}
            onDelete={() => onDeleteTask(task.id)}
            onMove={(newColumnId) => onMoveTask(task.id, newColumnId)}
          />
        ))}
      </div>

      <button className="btn-secondary" onClick={onAddTask}>
        + Add task
      </button>
    </div>
  );
}
