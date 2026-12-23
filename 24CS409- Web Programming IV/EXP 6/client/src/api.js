const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = API_BASE.replace(/\/api\/?$/, '');

async function request(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong.');
  }

  return data;
}

export const api = {
  login: (payload) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token) => request('/auth/me', {}, token),

  getProjects: (token) => request('/projects', {}, token),

  createProject: (payload, token) =>
    request(
      '/projects',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateProject: (id, payload, token) =>
    request(
      `/projects/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  getProjectById: (id, token) => request(`/projects/${id}`, {}, token),

  submitJoinRequest: (payload, token) =>
    request(
      '/join-requests',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  getSentJoinRequests: (token) => request('/join-requests/sent', {}, token),

  getReceivedJoinRequests: (token) =>
    request('/join-requests/received', {}, token),

  acceptJoinRequest: (id, token) =>
    request(`/join-requests/${id}/accept`, { method: 'PUT' }, token),

  rejectJoinRequest: (id, token) =>
    request(`/join-requests/${id}/reject`, { method: 'PUT' }, token),

  cancelJoinRequest: (id, token) =>
    request(`/join-requests/${id}`, { method: 'DELETE' }, token),

  getIdeas: (token) => request('/ideas', {}, token),

  createIdea: (payload, token) =>
    request(
      '/ideas',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateIdea: (id, payload, token) =>
    request(
      `/ideas/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  voteIdea: (id, token) =>
    request(`/ideas/${id}/vote`, { method: 'PUT' }, token),

  getCollaborators: (token) => request('/users', {}, token),

  getMessages: (token) => request('/messages', {}, token),
};
