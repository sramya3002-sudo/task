const BASE = 'https://task-1-bawa.onrender.com/api';

async function request(path, options = {}) {
  let res;

  try {
    res = await fetch(`${BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      ...options,
    });
  } catch (networkErr) {
    throw new Error(
      'Could not reach the server. Check your connection and try again.'
    );
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;

    try {
      const body = await res.json();

      if (body?.error) {
        message = body.error;
      }

      if (body?.message) {
        message = body.message;
      }
    } catch {
      // response wasn't JSON - keep default message
    }

    throw new Error(message);
  }

  if (res.status === 204) {
    return null;
  }

  return res.json();
}

export const api = {
  getBoard: (boardId) =>
    request(`/boards/${boardId}`),

  getTaskCounts: (boardId) =>
    request(`/boards/${boardId}/task-counts`),

  createTask: (task) =>
    request('/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    }),

  updateTask: (id, patch) =>
    request(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  moveTask: (id, columnId) =>
    request(`/tasks/${id}/move`, {
      method: 'PATCH',
      body: JSON.stringify({
        columnId,
      }),
    }),

  deleteTask: (id) =>
    request(`/tasks/${id}`, {
      method: 'DELETE',
    }),
};