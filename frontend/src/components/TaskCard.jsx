export default function TaskCard({ task, allColumns, onEdit, onDelete, onMove }) {
  return (
    <div
      className="task-card"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(task.id));
        e.dataTransfer.effectAllowed = 'move';
      }}
    >
      <div className="task-card-top">
        <div className="task-title">{task.title}</div>
        <span className={`priority-pill priority-${task.priority}`}>{task.priority}</span>
      </div>

      {task.description && <div className="task-desc">{task.description}</div>}

      <div className="task-actions">
        <select
          value={task.column_id}
          onChange={(e) => onMove(Number(e.target.value))}
          aria-label="Move task to another column"
        >
          {allColumns.map((col) => (
            <option key={col.id} value={col.id}>
              {col.name}
            </option>
          ))}
        </select>
        <button className="icon-btn" onClick={onEdit}>
          Edit
        </button>
        <button className="icon-btn" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  );
}
