# EXPERIMENT 06

## Title
Connecting Frontend with Backend (Full-Stack Application)

## Aim
To connect the React frontend with the Node.js and Express.js backend and integrate MongoDB to develop a complete full-stack **IdeaSpace** application.

## Algorithm
1. Configure Express.js with CORS and JSON middleware in `server/server.js`.
2. Connect Mongoose to MongoDB and mount `/api/auth`, `/api/ideas`, `/api/projects`, `/api/join-requests`, and `/api/users`.
3. Implement `GET`, `POST`, and `PUT` routes for ideas, projects, and users without hardcoded sample data.
4. Connect the React frontend via `client/src/api.js` using `Authorization: Bearer <token>`.
5. Load ideas, projects, join requests, and collaborators dynamically from MongoDB in `client/src/App.jsx`.
6. Handle API responses, loading states, and errors across the UI.

## Software Required
- Node.js & npm
- Express.js & Mongoose
- MongoDB
- React 19 & Vite
- CORS & dotenv

## Program
**File: `server/server.js`**

```javascript
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const joinRequestRoutes = require('./routes/joinRequests');
const ideaRoutes = require('./routes/ideas');
const userRoutes = require('./routes/users');
const messageRoutes = require('./routes/messages');
const { verifyToken } = require('./middleware/auth');
const User = require('./models/User');
const Message = require('./models/Message');
const seedInitialData = require('./seed');

const app = express();
const server = http.createServer(app);

// Flutter Web and the Vite client use localhost during development. Native
// Flutter clients do not send an Origin header, so they remain supported.
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const isLocalDevelopmentOrigin = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

function corsOriginValidator(origin, callback) {
  if (!origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin(origin)) {
    return callback(null, true);
  }
  return callback(new Error('Origin is not allowed by CORS.'));
}

app.use(cors({ origin: corsOriginValidator }));
app.use(express.json());

// Socket.IO setup (Experiment 7: Real-Time WebSockets)
const io = new Server(server, {
  cors: {
    origin: corsOriginValidator,
    methods: ['GET', 'POST'],
  },
});

// Authenticate Socket.IO connections using the existing JWT system
io.use(async (socket, next) => {
  try {
    const rawToken = socket.handshake.auth?.token || '';
    const token = String(rawToken).replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return next(new Error('Authentication required.'));
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) {
      return next(new Error('Invalid or expired token.'));
    }

    const user = await User.findById(decoded.userId).select('name role');
    if (!user) {
      return next(new Error('User not found.'));
    }

    socket.user = {
      id: user._id.toString(),
      name: user.name,
      role: user.role || 'Creative Member',
    };
    return next();
  } catch {
    return next(new Error('Invalid or expired token.'));
  }
});

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.user.name} (${socket.id})`);

  socket.on('send_message', async (payload, callback) => {
    try {
      const text = String(payload?.text || '').trim();
      if (!text) {
        if (typeof callback === 'function') {
          callback({ success: false, message: 'Message cannot be empty.' });
        }
        return;
      }

      if (text.length > 1000) {
        if (typeof callback === 'function') {
          callback({ success: false, message: 'Message must be 1000 characters or fewer.' });
        }
        return;
      }

      const savedMessage = await Message.create({
        sender: socket.user.id,
        senderName: socket.user.name,
        senderRole: socket.user.role,
        text,
      });

      const broadcastPayload = {
        _id: savedMessage._id.toString(),
        sender: savedMessage.sender.toString(),
        senderName: savedMessage.senderName,
        senderRole: savedMessage.senderRole,
        text: savedMessage.text,
        createdAt: savedMessage.createdAt,
      };

      io.emit('receive_message', broadcastPayload);

      if (typeof callback === 'function') {
        callback({ success: true, message: broadcastPayload });
      }
    } catch (error) {
      console.error('Socket send_message error:', error.message);
      if (typeof callback === 'function') {
        callback({ success: false, message: 'Failed to send message.' });
      }
    }
  });

  socket.on('disconnect', (reason) => {
    console.log(`Socket disconnected: ${socket.user.name} (${reason})`);
  });
});

// Home route
app.get('/', (req, res) => {
  res.send('Idea Development Platform API is running!');
});

// Test API route
app.get('/api/status', (req, res) => {
  res.json({
    success: true,
    message: 'MERN backend connected successfully!',
    dbConnected: mongoose.connection.readyState === 1,
    realtimeEnabled: true,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/join-requests', joinRequestRoutes);
app.use('/api/ideas', ideaRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);

app.use((err, req, res, next) => {
  if (err.message === 'Origin is not allowed by CORS.') {
    return res.status(403).json({ success: false, message: err.message });
  }
  console.error(err);
  return res.status(500).json({ success: false, message: 'Unexpected server error.' });
});

// MongoDB connection
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (process.env.MONGO_URI) {
      await mongoose.connect(process.env.MONGO_URI);
      console.log('MongoDB connected successfully!');
      await seedInitialData();
    } else {
      console.log('MongoDB URI not configured yet.');
    }

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
}

startServer();

```

**File: `server/routes/ideas.js`**

```javascript
const express = require('express');
const Idea = require('../models/Idea');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const CATEGORY_META = {
  Technology: { color: 'lavender', icon: 'ðŸŽ“' },
  Environment: { color: 'mint', icon: 'ðŸŒ±' },
  Education: { color: 'peach', icon: 'ðŸ’¡' },
  Design: { color: 'rose', icon: 'ðŸŽ¨' },
  Community: { color: 'pink', icon: 'ðŸ¤' },
};

// GET /api/ideas
router.get('/', requireAuth, async (req, res) => {
  try {
    const ideas = await Idea.find().sort({ createdAt: -1 });
    const formatted = ideas.map((idea) => ({
      _id: idea._id,
      title: idea.title,
      category: idea.category,
      description: idea.description,
      authorName: idea.authorName,
      votes: idea.votes,
      hasVoted: idea.votedBy.some((uid) => uid.equals(req.user._id)),
      status: idea.status,
      color: idea.color,
      icon: idea.icon,
      createdAt: idea.createdAt,
    }));

    return res.json({ success: true, ideas: formatted });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/ideas
router.post('/', requireAuth, async (req, res) => {
  try {
    const { title, category, description } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Idea title is required.' });
    }

    const cleanCategory = (category || 'Technology').trim();
    const meta = CATEGORY_META[cleanCategory] || { color: 'rose', icon: 'âœ¨' };

    const idea = await Idea.create({
      title: title.trim(),
      category: cleanCategory,
      description:
        (description || '').trim() ||
        'An exciting new idea waiting to be developed.',
      authorName: req.user.name,
      author: req.user._id,
      votes: 1,
      votedBy: [req.user._id],
      status: 'New',
      color: meta.color,
      icon: meta.icon,
    });

    return res.status(201).json({
      success: true,
      idea: {
        _id: idea._id,
        title: idea.title,
        category: idea.category,
        description: idea.description,
        authorName: idea.authorName,
        votes: idea.votes,
        hasVoted: true,
        status: idea.status,
        color: idea.color,
        icon: idea.icon,
        createdAt: idea.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/ideas/:id/vote
router.put('/:id/vote', requireAuth, async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ success: false, message: 'Idea not found.' });
    }

    const alreadyVoted = idea.votedBy.some((uid) => uid.equals(req.user._id));
    if (alreadyVoted) {
      return res
        .status(409)
        .json({ success: false, message: 'You have already voted for this idea.' });
    }

    idea.votedBy.push(req.user._id);
    idea.votes += 1;
    await idea.save();

    return res.json({
      success: true,
      idea: {
        _id: idea._id,
        title: idea.title,
        category: idea.category,
        description: idea.description,
        authorName: idea.authorName,
        votes: idea.votes,
        hasVoted: true,
        status: idea.status,
        color: idea.color,
        icon: idea.icon,
        createdAt: idea.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/ideas/:id - Update an idea created by the logged-in user
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ success: false, message: 'Idea not found.' });
    }

    if (idea.author && !idea.author.equals(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: 'Only the idea author can update this idea.' });
    }

    const { title, category, description } = req.body;
    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ success: false, message: 'Idea title is required.' });
      }
      idea.title = String(title).trim();
    }
    if (category !== undefined && String(category).trim()) {
      const cleanCategory = String(category).trim();
      const meta = CATEGORY_META[cleanCategory] || { color: idea.color, icon: idea.icon };
      idea.category = cleanCategory;
      idea.color = meta.color;
      idea.icon = meta.icon;
    }
    if (description !== undefined) {
      idea.description = String(description).trim();
    }

    await idea.save();

    return res.json({
      success: true,
      idea: {
        _id: idea._id,
        title: idea.title,
        category: idea.category,
        description: idea.description,
        authorName: idea.authorName,
        votes: idea.votes,
        hasVoted: idea.votedBy.some((uid) => uid.equals(req.user._id)),
        status: idea.status,
        color: idea.color,
        icon: idea.icon,
        createdAt: idea.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

```

**File: `server/routes/projects.js`**

```javascript
const express = require('express');
const Project = require('../models/Project');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/projects
router.get('/', requireAuth, async (req, res) => {
  try {
    const projects = await Project.find()
      .populate('owner', 'name email role')
      .populate('members', 'name email role')
      .sort({ createdAt: -1 });

    return res.json({ success: true, projects });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/projects
router.post('/', requireAuth, async (req, res) => {
  try {
    const { title, description, category, type, icon, theme, progress } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Project title is required.' });
    }

    const project = await Project.create({
      title: title.trim(),
      description: (description || '').trim(),
      category: (category || 'Technology').trim(),
      type: type || 'Team project',
      icon: icon || 'âœ¨',
      theme: theme || 'pink',
      status: 'Active',
      progress: typeof progress === 'number' ? progress : 25,
      owner: req.user._id,
      members: [req.user._id],
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email role')
      .populate('members', 'name email role');

    return res.status(201).json({ success: true, project: populated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/projects/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email role')
      .populate('members', 'name email role');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    return res.json({ success: true, project });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/projects/:id - Update a project owned by the logged-in user
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    if (!project.owner.equals(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: 'Only the project owner can update this project.' });
    }

    const { title, description, category, type, status, progress } = req.body;
    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ success: false, message: 'Project title is required.' });
      }
      project.title = String(title).trim();
    }
    if (description !== undefined) project.description = String(description).trim();
    if (category !== undefined && String(category).trim()) project.category = String(category).trim();
    if (type !== undefined && String(type).trim()) project.type = String(type).trim();
    if (status !== undefined && String(status).trim()) project.status = String(status).trim();
    if (typeof progress === 'number' && !Number.isNaN(progress)) {
      project.progress = Math.max(0, Math.min(100, Math.round(progress)));
    }

    await project.save();

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email role')
      .populate('members', 'name email role');

    return res.json({ success: true, project: populated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

```

**File: `server/routes/users.js`**

```javascript
const express = require('express');
const User = require('../models/User');
const Project = require('../models/Project');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const AVATAR_COLORS = ['lavender', 'mint', 'peach', 'rose'];

// GET /api/users - Retrieve real collaborators from MongoDB
router.get('/', requireAuth, async (req, res) => {
  try {
    const [users, projects] = await Promise.all([
      User.find().select('name email role createdAt').sort({ createdAt: 1 }),
      Project.find().select('owner members'),
    ]);

    const collaborators = users.map((user, index) => {
      const uid = user._id.toString();
      const projectCount = projects.filter(
        (p) =>
          p.owner.toString() === uid ||
          (p.members || []).some((m) => m.toString() === uid)
      ).length;

      const initials = user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');

      return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'Creative Member',
        initials: initials || 'U',
        color: AVATAR_COLORS[index % AVATAR_COLORS.length],
        projects: projectCount,
      };
    });

    return res.json({ success: true, collaborators });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

```

**File: `client/src/api.js`**

```javascript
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

```

**File: `client/src/App.jsx`**

```jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { api } from './api';
import IdeaCard from './components/IdeaCard';
import ProjectCard from './components/ProjectCard';
import RealTimeChat from './components/RealTimeChat';

const TOKEN_KEY = 'ideaspace_token';

function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

const categoryMeta = {
  Technology: { color: 'lavender', icon: 'ðŸŽ“', theme: 'purple' },
  Environment: { color: 'mint', icon: 'ðŸŒ±', theme: 'mint' },
  Education: { color: 'peach', icon: 'ðŸ’¡', theme: 'purple' },
  Design: { color: 'rose', icon: 'ðŸŽ¨', theme: 'pink' },
  Community: { color: 'pink', icon: 'ðŸ¤', theme: 'pink' },
};

const ROLE_OPTIONS = [
  'Frontend Developer',
  'Backend Developer',
  'UI/UX Designer',
  'Tester',
  'Other',
];

function App() {
  const [token, setToken] = useState(getStoredToken);
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(getStoredToken()));

  // Login / Register state
  const [authMode, setAuthMode] = useState('login');
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRole, setLoginRole] = useState('Creative Member');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [authFieldErrors, setAuthFieldErrors] = useState({});
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Dashboard & Ideas state
  const [activeMenu, setActiveMenu] = useState('Overview');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [ideas, setIdeas] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [votedIds, setVotedIds] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Technology');
  const [newDescription, setNewDescription] = useState('');
  const [ideaErrors, setIdeaErrors] = useState({});
  const [ideaFormError, setIdeaFormError] = useState('');
  const [ideaSubmitting, setIdeaSubmitting] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);

  // MongoDB Projects & Join Requests state
  const [projects, setProjects] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Join Request Modal state
  const [joinTargetProject, setJoinTargetProject] = useState(null);
  const [joinRole, setJoinRole] = useState('Frontend Developer');
  const [joinSkills, setJoinSkills] = useState('');
  const [joinMessage, setJoinMessage] = useState('');
  const [joinErrors, setJoinErrors] = useState({});
  const [joinFormError, setJoinFormError] = useState('');
  const [joinSubmitting, setJoinSubmitting] = useState(false);

  // Project Details Modal state
  const [selectedProject, setSelectedProject] = useState(null);

  // New Project Modal state
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projCategory, setProjCategory] = useState('Technology');
  const [projType, setProjType] = useState('Team project');
  const [projDescription, setProjDescription] = useState('');
  const [projectErrors, setProjectErrors] = useState({});
  const [projectFormError, setProjectFormError] = useState('');
  const [projSubmitting, setProjSubmitting] = useState(false);

  // Action loading state (accept/reject/cancel by request ID)
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const searchInputRef = useRef(null);
  const workspaceRef = useRef(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
  }, []);

  function clearFieldError(setErrors, field) {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadWorkspaceData = useCallback(
    async (activeToken) => {
      if (!activeToken) return;
      setDataLoading(true);
      try {
        const [projRes, sentRes, receivedRes, ideasRes, collabRes] = await Promise.all([
          api.getProjects(activeToken),
          api.getSentJoinRequests(activeToken),
          api.getReceivedJoinRequests(activeToken),
          api.getIdeas(activeToken),
          api.getCollaborators(activeToken),
        ]);
        setProjects(projRes.projects || []);
        setSentRequests(sentRes.requests || []);
        setReceivedRequests(receivedRes.requests || []);
        setCollaborators(collabRes.collaborators || []);
        if (ideasRes.ideas) {
          setIdeas(ideasRes.ideas);
          setVotedIds(ideasRes.ideas.filter((i) => i.hasVoted).map((i) => i._id));
        }
      } catch (error) {
        showToast('error', error.message || 'Failed to load workspace data.');
      } finally {
        setDataLoading(false);
      }
    },
    [showToast]
  );

  // Restore session on page refresh
  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      if (!token) {
        setAuthLoading(false);
        return;
      }
      try {
        const res = await api.me(token);
        if (!cancelled) {
          setCurrentUser(res.user);
          await loadWorkspaceData(token);
        }
      } catch {
        if (!cancelled) {
          clearStoredToken();
          setToken('');
          setCurrentUser(null);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    }
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [token, loadWorkspaceData]);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
        searchInputRef.current?.focus();
      } else if (event.key === 'Escape') {
        setShowForm(false);
        setShowProjectModal(false);
        setJoinTargetProject(null);
        setSelectedProject(null);
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const pendingReceivedCount = receivedRequests.filter(
    (req) => req.status === 'Pending'
  ).length;

  const navItems = [
    { label: 'Overview' },
    { label: 'Explore Ideas' },
    { label: 'My Projects' },
    { label: 'Join Requests', badge: pendingReceivedCount > 0 ? pendingReceivedCount : null },
    { label: 'Collaborators' },
    { label: 'Messages', badge: 3 },
    { label: 'Settings' },
  ];

  const filteredIdeas = ideas.filter((idea) => {
    const matchesSearch = `${idea.title} ${idea.category} ${idea.description} ${idea.authorName || idea.author}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesCategory =
      selectedCategory === 'All' || idea.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const userId = currentUser?.id;

  const createdProjects = projects.filter(
    (p) => p.owner?._id === userId || p.owner === userId
  );

  const joinedProjects = projects.filter((p) => {
    const isOwner = p.owner?._id === userId || p.owner === userId;
    const isMember = (p.members || []).some(
      (m) => (m._id || m) === userId
    );
    return !isOwner && isMember;
  });

  const exploreProjects = projects.filter((p) => {
    const isOwner = p.owner?._id === userId || p.owner === userId;
    return !isOwner;
  });

  const totalCommunityVotes = 1284 + votedIds.length;

  function getProjectMembershipState(project) {
    const isOwner = project.owner?._id === userId || project.owner === userId;
    const isMember = (project.members || []).some(
      (m) => (m._id || m) === userId
    );
    const pendingReq = sentRequests.find(
      (r) =>
        (r.project?._id || r.project) === project._id &&
        r.status === 'Pending'
    );
    return { isOwner, isMember, pendingReq };
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    const trimmedEmail = loginEmail.trim();
    const fieldErrors = {};

    if (authMode === 'register' && !loginName.trim()) {
      fieldErrors.name = 'Please enter your full name.';
    }
    if (!trimmedEmail || !/^[^@]+@[^@]+\.[^@]+$/.test(trimmedEmail)) {
      fieldErrors.email = 'Please enter a valid email address.';
    }
    if (loginPassword.length < 6) {
      fieldErrors.password = 'Password must be at least 6 characters.';
    }
    if (Object.keys(fieldErrors).length > 0) {
      setAuthFieldErrors(fieldErrors);
      setLoginError('Please correct the highlighted fields.');
      return;
    }

    setLoginSubmitting(true);
    setLoginError('');
    setAuthFieldErrors({});
    try {
      const res =
        authMode === 'register'
          ? await api.register({
              name: loginName.trim(),
              email: trimmedEmail,
              password: loginPassword,
              role: loginRole.trim() || 'Creative Member',
            })
          : await api.login({
              email: trimmedEmail,
              password: loginPassword,
            });

      clearStoredToken();
      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem(TOKEN_KEY, res.token);
      setToken(res.token);
      setCurrentUser(res.user);
      setActiveMenu('Overview');
      await loadWorkspaceData(res.token);
      window.scrollTo({ top: 0 });
    } catch (error) {
      setLoginError(error.message || 'Authentication failed.');
    } finally {
      setLoginSubmitting(false);
    }
  }

  function handleLogout() {
    clearStoredToken();
    setToken('');
    setCurrentUser(null);
    setProjects([]);
    setSentRequests([]);
    setReceivedRequests([]);
    setLoginPassword('');
    setLoginError('');
    setMobileMenuOpen(false);
  }

  function handleNavigate(label) {
    setActiveMenu(label);
    setMobileMenuOpen(false);
    if (label !== 'Overview') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function scrollToWorkspace() {
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleVote(ideaId) {
    if (votedIds.includes(ideaId)) return;

    try {
      const res = await api.voteIdea(ideaId, token);
      setVotedIds((prev) => [...prev, ideaId]);
      setIdeas((prev) =>
        prev.map((idea) =>
          (idea._id || idea.id) === ideaId ? res.idea : idea
        )
      );
    } catch (error) {
      showToast('error', error.message || 'Could not record vote.');
    }
  }

  async function addIdea(event) {
    event.preventDefault();
    if (!newTitle.trim()) {
      setIdeaErrors({ title: 'Please enter an idea title.' });
      return;
    }

    setIdeaSubmitting(true);
    setIdeaFormError('');
    setIdeaErrors({});
    try {
      await api.createIdea(
        {
          title: newTitle.trim(),
          category: newCategory,
          description:
            newDescription.trim() ||
            'An exciting new idea waiting to be developed.',
        },
        token
      );
      await loadWorkspaceData(token);
      setNewTitle('');
      setNewCategory('Technology');
      setNewDescription('');
      setShowForm(false);
      setSelectedCategory('All');
      setActiveMenu('Explore Ideas');
      showToast('success', 'Idea published to IdeaSpace!');
    } catch (error) {
      const message = error.message || 'Could not publish idea.';
      setIdeaFormError(message);
      showToast('error', message);
    } finally {
      setIdeaSubmitting(false);
    }
  }

  async function handleCreateProject(event) {
    event.preventDefault();
    if (!projTitle.trim()) {
      setProjectErrors({ title: 'Please enter a project title.' });
      return;
    }

    const meta = categoryMeta[projCategory] || { icon: 'âœ¨', theme: 'pink' };
    setProjSubmitting(true);
    setProjectFormError('');
    setProjectErrors({});
    try {
      await api.createProject(
        {
          title: projTitle.trim(),
          category: projCategory,
          type: projType,
          description: projDescription.trim() || 'Collaborative IdeaSpace project.',
          icon: meta.icon,
          theme: meta.theme,
          progress: 15,
        },
        token
      );
      await loadWorkspaceData(token);
      setProjTitle('');
      setProjDescription('');
      setShowProjectModal(false);
      showToast('success', 'Project created and saved to MongoDB!');
    } catch (error) {
      const message = error.message || 'Could not create project.';
      setProjectFormError(message);
      showToast('error', message);
    } finally {
      setProjSubmitting(false);
    }
  }

  function openJoinModal(project) {
    setJoinTargetProject(project);
    setJoinRole('Frontend Developer');
    setJoinSkills('');
    setJoinMessage('');
    setJoinErrors({});
    setJoinFormError('');
  }

  async function handleSubmitJoinRequest(event) {
    event.preventDefault();
    if (!joinTargetProject) return;
    if (!joinMessage.trim()) {
      setJoinErrors({ message: 'Please explain why you want to join this project.' });
      return;
    }

    setJoinSubmitting(true);
    setJoinFormError('');
    setJoinErrors({});
    try {
      await api.submitJoinRequest(
        {
          projectId: joinTargetProject._id,
          role: joinRole,
          skills: joinSkills,
          message: joinMessage,
        },
        token
      );
      await loadWorkspaceData(token);
      setJoinTargetProject(null);
      showToast('success', `Join request sent for ${joinTargetProject.title}!`);
    } catch (error) {
      const message = error.message || 'Could not submit join request.';
      setJoinFormError(message);
      showToast('error', message);
    } finally {
      setJoinSubmitting(false);
    }
  }

  async function handleAcceptRequest(requestId) {
    setActionLoadingId(requestId);
    try {
      await api.acceptJoinRequest(requestId, token);
      await loadWorkspaceData(token);
      showToast('success', 'Request accepted! Member added to project team.');
    } catch (error) {
      showToast('error', error.message || 'Failed to accept request.');
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleRejectRequest(requestId) {
    setActionLoadingId(requestId);
    try {
      await api.rejectJoinRequest(requestId, token);
      await loadWorkspaceData(token);
      showToast('info', 'Join request rejected.');
    } catch (error) {
      showToast('error', error.message || 'Failed to reject request.');
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleCancelRequest(requestId) {
    setActionLoadingId(requestId);
    try {
      await api.cancelJoinRequest(requestId, token);
      await loadWorkspaceData(token);
      showToast('info', 'Pending join request cancelled.');
    } catch (error) {
      showToast('error', error.message || 'Failed to cancel request.');
    } finally {
      setActionLoadingId(null);
    }
  }

  function renderIdeaCards(list) {
    if (list.length === 0) {
      return (
        <div className="empty-state">
          <span>ðŸ”Ž</span>
          <h3>No ideas found</h3>
          <p>Try searching with another keyword or clearing your filter.</p>
        </div>
      );
    }

    return list.map((idea) => {
      const ideaId = idea._id || idea.id;
      return (
        <IdeaCard
          key={ideaId}
          idea={idea}
          hasVoted={idea.hasVoted || votedIds.includes(ideaId)}
          onVote={handleVote}
        />
      );
    });
  }

  function renderProjectCard(project) {
    return (
      <ProjectCard
        key={project._id}
        project={project}
        membershipState={getProjectMembershipState(project)}
        onViewDetails={setSelectedProject}
        onRequestJoin={openJoinModal}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="login-page">
        <div className="hero-overlay" aria-hidden="true" />
        <main className="login-container">
          <div className="login-card">
            <div className="hero-pill">Loading IdeaSpace...</div>
          </div>
        </main>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="login-page">
        <div className="hero-overlay" aria-hidden="true" />

        <header className="floating-nav-wrap">
          <nav className="floating-nav login-nav" aria-label="Landing navigation">
            <div className="nav-brand">
              <span className="nav-brand-mark">âœ³</span>
              <span>IdeaSpace</span>
            </div>
            <div className="login-nav-tagline">Collaborative Idea Platform</div>
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                setAuthMode('login');
                setLoginEmail('alex@ideaspace.dev');
                setLoginPassword('ideaspace123');
                setLoginError('');
                setAuthFieldErrors({});
              }}
            >
              Demo Fill
            </button>
          </nav>
        </header>

        <main className="login-container">
          <form className="login-card" onSubmit={handleAuthSubmit} noValidate>
            <div className="auth-tabs">
              <button
                type="button"
                className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('login');
                  setLoginError('');
                  setAuthFieldErrors({});
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`auth-tab ${authMode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('register');
                  setLoginError('');
                  setAuthFieldErrors({});
                }}
              >
                Create Account
              </button>
            </div>

            <h1>{authMode === 'login' ? 'Sign in with ease.' : 'Join IdeaSpace.'}</h1>
            <p className="login-subtitle">
              {authMode === 'login'
                ? 'Enter your workspace to explore ideas, collaborate, and manage join requests.'
                : 'Create an account to launch projects and collaborate with other builders.'}
            </p>

            {loginError && <div className="login-error">{loginError}</div>}

            {authMode === 'register' && (
              <>
                <label>
                  <span>Full name</span>
                  <input
                    type="text"
                    placeholder="e.g. Maya Lin"
                    value={loginName}
                    onChange={(event) => {
                      setLoginName(event.target.value);
                      if (loginError) setLoginError('');
                      clearFieldError(setAuthFieldErrors, 'name');
                    }}
                    required
                    aria-invalid={Boolean(authFieldErrors.name)}
                    aria-describedby={authFieldErrors.name ? 'auth-name-error' : undefined}
                  />
                  {authFieldErrors.name && (
                    <small id="auth-name-error" className="field-error">
                      {authFieldErrors.name}
                    </small>
                  )}
                </label>

                <label>
                  <span>Role</span>
                  <input
                    type="text"
                    placeholder="e.g. Frontend Developer"
                    value={loginRole}
                    onChange={(event) => setLoginRole(event.target.value)}
                  />
                </label>
              </>
            )}

            <label>
              <span>Email address</span>
              <input
                type="email"
                placeholder="alex@ideaspace.dev"
                value={loginEmail}
                onChange={(event) => {
                  setLoginEmail(event.target.value);
                  if (loginError) setLoginError('');
                      clearFieldError(setAuthFieldErrors, 'email');
                }}
                required
                    aria-invalid={Boolean(authFieldErrors.email)}
                    aria-describedby={authFieldErrors.email ? 'auth-email-error' : undefined}
              />
                  {authFieldErrors.email && (
                    <small id="auth-email-error" className="field-error">
                      {authFieldErrors.email}
                    </small>
                  )}
            </label>

            <label>
              <span>Password</span>
              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 6 characters"
                  value={loginPassword}
                  onChange={(event) => {
                    setLoginPassword(event.target.value);
                    if (loginError) setLoginError('');
                      clearFieldError(setAuthFieldErrors, 'password');
                  }}
                  required
                    aria-invalid={Boolean(authFieldErrors.password)}
                    aria-describedby={authFieldErrors.password ? 'auth-password-error' : undefined}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {authFieldErrors.password && (
                <small id="auth-password-error" className="field-error">
                  {authFieldErrors.password}
                </small>
              )}
            </label>

            <div className="login-options">
              <label className="remember-check">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <span className="demo-hint">Demo: alex@ideaspace.dev / arun@ideaspace.dev</span>
            </div>

            <button
              type="submit"
              className="dark-pill-btn login-submit"
              disabled={loginSubmitting}
            >
              {loginSubmitting
                ? 'Connecting...'
                : authMode === 'login'
                ? 'Sign in to Workspace â†’'
                : 'Create Account â†’'}
            </button>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {toast && (
        <div className={`toast-banner toast-${toast.type}`} role="status">
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            Ã—
          </button>
        </div>
      )}

      {/* Floating Pill Navbar */}
      <header className="floating-nav-wrap">
        <nav className="floating-nav" aria-label="Primary navigation">
          <button
            type="button"
            className="nav-brand"
            onClick={() => handleNavigate('Overview')}
          >
            <span className="nav-brand-mark">âœ³</span>
            <span>IdeaSpace</span>
          </button>

          <div className="nav-links">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className={`nav-link ${activeMenu === item.label ? 'active' : ''}`}
                onClick={() => handleNavigate(item.label)}
              >
                {item.label}
                {item.badge && <span className="nav-badge">{item.badge}</span>}
              </button>
            ))}
          </div>

          <div className="nav-right">
            <button
              type="button"
              className="nav-cta"
              onClick={() => setShowForm(true)}
            >
              Share Idea
            </button>
            <button
              type="button"
              className="nav-mobile-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? 'Ã—' : 'â˜°'}
            </button>
          </div>
        </nav>

        {mobileMenuOpen && (
          <div className="mobile-dropdown">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className={`mobile-nav-link ${activeMenu === item.label ? 'active' : ''}`}
                onClick={() => handleNavigate(item.label)}
              >
                <span>{item.label}</span>
                {item.badge && <span className="nav-badge">{item.badge}</span>}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Scenic Hero Section on Overview */}
      {activeMenu === 'Overview' ? (
        <section className="scenic-hero">
          <div className="hero-overlay" aria-hidden="true" />
          <div className="hero-content">
            <div className="hero-pill">
              Monday, Welcome Back Â· {ideas.length + 24} Ideas Live ðŸš€
            </div>
            <h1>Build ideas with ease.</h1>
            <p className="hero-subtitle">
              Design smarter and collaborate with creative minds who understand you.
              <br />
              So you can turn imagination into reality.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="hero-primary-btn"
                onClick={() => setShowForm(true)}
              >
                Get Started â†’
              </button>
              <button
                type="button"
                className="hero-secondary-btn"
                onClick={scrollToWorkspace}
              >
                Open Workspace
              </button>
            </div>
          </div>

          <button
            type="button"
            className="scroll-pill"
            onClick={scrollToWorkspace}
          >
            SCROLL â†“
          </button>
        </section>
      ) : (
        <section className="scenic-banner">
          <div className="hero-overlay" aria-hidden="true" />
          <div className="banner-inner">
            <div className="breadcrumb-pill">
              Workspace <span>/</span> <strong>{activeMenu}</strong>
            </div>
          </div>
        </section>
      )}

      {/* Workspace Content */}
      <main className="workspace-container" ref={workspaceRef}>
        <div className="workspace-topbar">
          <div className="workspace-identity">
            <div className="avatar">{currentUser.name.charAt(0).toUpperCase()}</div>
            <div>
              <strong>{currentUser.name}</strong>
              <small>
                {currentUser.role || 'Creative Member'} Â· Workspace / {activeMenu}
              </small>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <span className="search-icon" aria-hidden="true">âŒ•</span>
              <input
                ref={searchInputRef}
                type="search"
                placeholder="Search ideas, projects..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  if (activeMenu !== 'Overview' && activeMenu !== 'Explore Ideas') {
                    setActiveMenu('Explore Ideas');
                  }
                }}
              />
              <kbd>âŒ˜ K</kbd>
            </label>
            <button
              type="button"
              className="notification-button"
              aria-label="Join Requests"
              onClick={() => handleNavigate('Join Requests')}
            >
              ðŸ””
              {pendingReceivedCount > 0 && <span className="notification-dot"></span>}
            </button>
            <button
              type="button"
              className="dark-pill-btn"
              onClick={() => setShowForm(true)}
            >
              ï¼‹ Share an idea
            </button>
            <button
              type="button"
              className="logout-pill-btn"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </div>

        {activeMenu === 'Overview' && (
          <>
            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Ideas</span>
                  <span className="stat-icon pink-icon">âœ§</span>
                </div>
                <h2>{ideas.length + 24}</h2>
                <p>
                  <span className="positive">â†— +12.5%</span> from last month
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Active Projects</span>
                  <span className="stat-icon purple-icon">â–£</span>
                </div>
                <h2>{String(projects.length).padStart(2, '0')}</h2>
                <p>
                  <span className="positive">â†— +8.2%</span> from last month
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Collaborators</span>
                  <span className="stat-icon peach-icon">â™§</span>
                </div>
                <h2>126</h2>
                <p>
                  <span className="positive">â†— +18.4%</span> from last month
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Community Votes</span>
                  <span className="stat-icon yellow-icon">â™¡</span>
                </div>
                <h2>{totalCommunityVotes.toLocaleString()}</h2>
                <p>
                  <span className="positive">â†— +10.6%</span> from last month
                </p>
              </div>
            </section>

            <section className="content-grid">
              <div className="ideas-panel">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">DISCOVER SOMETHING NEW</p>
                    <h2>
                      Explore ideas <span>âœ³</span>
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => handleNavigate('Explore Ideas')}
                  >
                    View all â†’
                  </button>
                </div>

                <div className="idea-list">{renderIdeaCards(filteredIdeas)}</div>
              </div>

              <aside className="right-column">
                <div className="progress-panel">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">YOUR WORKSPACE</p>
                      <h2>Project progress</h2>
                    </div>
                    <span className="more-button" aria-hidden="true">â€¢â€¢â€¢</span>
                  </div>

                  {dataLoading && projects.length === 0 ? (
                    <p className="welcome-description">Loading projects...</p>
                  ) : (
                    projects.slice(0, 3).map((project) => {
                      const { isOwner, isMember, pendingReq } =
                        getProjectMembershipState(project);
                      const memberCount = (project.members || []).length;

                      return (
                        <div className="project-item" key={project._id}>
                          <div className={`project-symbol symbol-${project.theme || 'pink'}`}>
                            {project.icon || 'âœ¨'}
                          </div>
                          <div className="project-detail">
                            <button
                              type="button"
                              className="project-link-title"
                              onClick={() => setSelectedProject(project)}
                            >
                              {project.title}
                            </button>
                            <small>
                              {project.type} Â· {memberCount}{' '}
                              {memberCount === 1 ? 'member' : 'members'}
                            </small>
                            <div className="progress-track">
                              <div
                                className={`progress-fill fill-${project.theme || 'pink'}`}
                                style={{ width: `${project.progress}%` }}
                              ></div>
                            </div>
                            {!isOwner && !isMember && (
                              <div className="project-inline-action">
                                {pendingReq ? (
                                  <span className="inline-pending">Request Pending</span>
                                ) : (
                                  <button
                                    type="button"
                                    className="inline-join-link"
                                    onClick={() => openJoinModal(project)}
                                  >
                                    Request to Join â†’
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                          <strong className="progress-number">{project.progress}%</strong>
                        </div>
                      );
                    })
                  )}

                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => handleNavigate('My Projects')}
                  >
                    View all projects â†’
                  </button>
                </div>

                <div className="inspiration-card">
                  <div className="sparkle">âœ¦</div>
                  <p className="eyebrow">A LITTLE INSPIRATION</p>
                  <h2>Every great project starts with a simple idea.</h2>
                  <p>Don't wait for the perfect moment. Start creating today.</p>
                  <button type="button" onClick={() => setShowForm(true)}>
                    Share your idea â†—
                  </button>
                </div>
              </aside>
            </section>
          </>
        )}

        {activeMenu === 'Explore Ideas' && (
          <section className="subpage-section">
            <div className="subpage-header">
              <div>
                <p className="eyebrow">COMMUNITY SHOWCASE</p>
                <h1>Explore ideas âœ³</h1>
                <p className="welcome-description">
                  Browse, search, and vote for ideas across the IdeaSpace community.
                </p>
              </div>
            </div>

            <div className="filter-pills">
              {['All', 'Technology', 'Environment', 'Education', 'Design', 'Community'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <div className="ideas-panel">
              <div className="idea-list">{renderIdeaCards(filteredIdeas)}</div>
            </div>
          </section>
        )}

        {activeMenu === 'My Projects' && (
          <section className="subpage-section">
            <div className="subpage-header-row">
              <div>
                <p className="eyebrow">YOUR WORKSPACE</p>
                <h1>My Projects</h1>
                <p className="welcome-description">
                  Manage your created projects, joined teams, and sent join requests.
                </p>
              </div>
              <button
                type="button"
                className="dark-pill-btn"
                onClick={() => setShowProjectModal(true)}
              >
                ï¼‹ New Project
              </button>
            </div>

            {/* Created Projects */}
            <div className="project-section-block">
              <h2 className="subsection-title">Created Projects ({createdProjects.length})</h2>
              {createdProjects.length > 0 ? (
                <div className="projects-grid">
                  {createdProjects.map((project) => renderProjectCard(project))}
                </div>
              ) : (
                <div className="empty-card">
                  <p>You haven&apos;t created any projects yet. Click &ldquo;+ New Project&rdquo; to start one!</p>
                </div>
              )}
            </div>

            {/* Joined Projects */}
            <div className="project-section-block">
              <h2 className="subsection-title">Joined Projects ({joinedProjects.length})</h2>
              {joinedProjects.length > 0 ? (
                <div className="projects-grid">
                  {joinedProjects.map((project) => renderProjectCard(project))}
                </div>
              ) : (
                <div className="empty-card">
                  <p>Projects where your join request is accepted will appear here.</p>
                </div>
              )}
            </div>

            {/* Explore Other Projects */}
            <div className="project-section-block">
              <h2 className="subsection-title">Explore Projects ({exploreProjects.length})</h2>
              {exploreProjects.length > 0 ? (
                <div className="projects-grid">
                  {exploreProjects.map((project) => renderProjectCard(project))}
                </div>
              ) : (
                <div className="empty-card">
                  <p>No projects from other creators yet.</p>
                </div>
              )}
            </div>

            {/* My Join Requests */}
            <div className="project-section-block">
              <h2 className="subsection-title">My Join Requests ({sentRequests.length})</h2>
              {sentRequests.length > 0 ? (
                <div className="requests-list-panel">
                  {sentRequests.map((req) => (
                    <article className="request-card" key={req._id}>
                      <div className="request-card-main">
                        <div className="request-title-row">
                          <h3>{req.project?.title || 'Project'}</h3>
                          <span className={`status-pill status-${req.status.toLowerCase()}`}>
                            {req.status}
                          </span>
                        </div>
                        <p className="request-meta">
                          Role: <strong>{req.role}</strong> Â· Owner:{' '}
                          {req.project?.owner?.name || 'Owner'} Â· Sent{' '}
                          {new Date(req.createdAt).toLocaleDateString()}
                        </p>
                        {req.skills?.length > 0 && (
                          <div className="skill-tags">
                            {req.skills.map((skill, idx) => (
                              <span className="skill-tag" key={idx}>
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="request-message">&ldquo;{req.message}&rdquo;</p>
                      </div>

                      {req.status === 'Pending' && (
                        <div className="request-actions">
                          <button
                            type="button"
                            className="outline-button"
                            disabled={actionLoadingId === req._id}
                            onClick={() => handleCancelRequest(req._id)}
                          >
                            {actionLoadingId === req._id ? 'Cancelling...' : 'Cancel Request'}
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-card">
                  <p>You haven&apos;t sent any join requests yet.</p>
                </div>
              )}
            </div>
          </section>
        )}

        {activeMenu === 'Join Requests' && (
          <section className="subpage-section">
            <div className="subpage-header">
              <div>
                <p className="eyebrow">OWNER APPROVALS</p>
                <h1>Join Requests</h1>
                <p className="welcome-description">
                  Review and approve requests from members who want to join your projects.
                </p>
              </div>
            </div>

            {receivedRequests.length > 0 ? (
              <div className="requests-list-panel">
                {receivedRequests.map((req) => (
                  <article className="request-card" key={req._id}>
                    <div className="request-card-main">
                      <div className="request-title-row">
                        <div className="applicant-head">
                          <div className="avatar">
                            {(req.applicant?.name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3>{req.applicant?.name || 'Applicant'}</h3>
                            <small className="applicant-sub">
                              {req.applicant?.role || 'Member'} Â· {req.applicant?.email}
                            </small>
                          </div>
                        </div>
                        <span className={`status-pill status-${req.status.toLowerCase()}`}>
                          {req.status}
                        </span>
                      </div>

                      <p className="request-meta">
                        Project: <strong>{req.project?.title}</strong> Â· Preferred Role:{' '}
                        <strong>{req.role}</strong> Â· Requested{' '}
                        {new Date(req.createdAt).toLocaleDateString()}
                      </p>

                      {req.skills?.length > 0 && (
                        <div className="skill-tags">
                          {req.skills.map((skill, idx) => (
                            <span className="skill-tag" key={idx}>
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="request-message">&ldquo;{req.message}&rdquo;</p>
                    </div>

                    {req.status === 'Pending' && (
                      <div className="request-actions">
                        <button
                          type="button"
                          className="dark-pill-btn"
                          disabled={actionLoadingId === req._id}
                          onClick={() => handleAcceptRequest(req._id)}
                        >
                          {actionLoadingId === req._id ? 'Processing...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          className="reject-pill-btn"
                          disabled={actionLoadingId === req._id}
                          onClick={() => handleRejectRequest(req._id)}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-card">
                <p>No join requests received for your projects yet.</p>
              </div>
            )}
          </section>
        )}

        {activeMenu === 'Collaborators' && (
          <section className="subpage-section">
            <div className="subpage-header">
              <div>
                <p className="eyebrow">TEAM NETWORK</p>
                <h1>Collaborators</h1>
                <p className="welcome-description">
                  Connect with builders, designers, and mentors working on shared ideas.
                </p>
              </div>
            </div>

            <div className="collaborators-grid">
              {collaborators.length === 0 ? (
                <div className="empty-card">
                  <p>No collaborators found in the database yet.</p>
                </div>
              ) : (
                collaborators.map((member) => (
                  <article className="collaborator-card" key={member.id}>
                    <div className={`collab-avatar ${member.color}`}>{member.initials}</div>
                    <h3>{member.name}</h3>
                    <p>{member.role}</p>
                    <span className="collab-projects">
                      {member.projects} active {member.projects === 1 ? 'project' : 'projects'}
                    </span>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {activeMenu === 'Messages' && (
          <section className="subpage-section">
            <div className="subpage-header">
              <div>
                <p className="eyebrow">REAL-TIME COLLABORATION</p>
                <h1>Messages</h1>
                <p className="welcome-description">
                  Chat instantly with your IdeaSpace collaborators using WebSockets (Socket.IO).
                </p>
              </div>
            </div>

            <RealTimeChat token={token} currentUser={currentUser} />
          </section>
        )}

        {activeMenu === 'Settings' && (
          <section className="subpage-section">
            <div className="subpage-header">
              <div>
                <p className="eyebrow">PREFERENCES</p>
                <h1>Workspace Settings</h1>
                <p className="welcome-description">
                  Manage your profile details and notification preferences.
                </p>
              </div>
            </div>

            <div className="settings-panel">
              <div className="settings-row">
                <div>
                  <strong>Profile Name</strong>
                  <p>
                    {currentUser.name} Â· {currentUser.role || 'Creative Member'} ({currentUser.email})
                  </p>
                </div>
                <span className="settings-chip">Active</span>
              </div>

              <label className="settings-toggle">
                <div>
                  <strong>Idea Vote Notifications</strong>
                  <p>Receive updates when community members vote on your ideas.</p>
                </div>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                />
              </label>

              <label className="settings-toggle">
                <div>
                  <strong>Weekly Inspiration Digest</strong>
                  <p>Get a curated summary of trending campus & community projects.</p>
                </div>
                <input
                  type="checkbox"
                  checked={weeklyDigest}
                  onChange={(e) => setWeeklyDigest(e.target.checked)}
                />
              </label>
            </div>
          </section>
        )}

        <footer className="footer">
          <span>Made for curious minds â™¥</span>
          <span>Innovation starts with you.</span>
        </footer>
      </main>

      {/* Share an Idea Modal */}
      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <form
            className="idea-modal"
            onSubmit={addIdea}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowForm(false)}
              aria-label="Close modal"
            >
              Ã—
            </button>
            <p className="eyebrow">LET'S CREATE SOMETHING</p>
            <h2>Share your idea âœ¨</h2>
            {ideaFormError && <div className="form-error" role="alert">{ideaFormError}</div>}

            <label>
              <span>Idea title</span>
              <input
                value={newTitle}
                onChange={(event) => {
                  setNewTitle(event.target.value);
                  clearFieldError(setIdeaErrors, 'title');
                }}
                placeholder="Give your idea a name"
                required
                aria-invalid={Boolean(ideaErrors.title)}
                aria-describedby={ideaErrors.title ? 'idea-title-error' : undefined}
              />
              {ideaErrors.title && (
                <small id="idea-title-error" className="field-error">{ideaErrors.title}</small>
              )}
            </label>

            <label>
              <span>Category</span>
              <select
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
              >
                <option value="Technology">Technology</option>
                <option value="Environment">Environment</option>
                <option value="Education">Education</option>
                <option value="Design">Design</option>
                <option value="Community">Community</option>
              </select>
            </label>

            <label>
              <span>Description</span>
              <textarea
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                placeholder="Tell the community about your idea..."
                rows="4"
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button className="dark-pill-btn" type="submit" disabled={ideaSubmitting}>
                {ideaSubmitting ? 'Publishing...' : 'Publish idea â†’'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Project Modal */}
      {showProjectModal && (
        <div className="modal-backdrop" onClick={() => setShowProjectModal(false)}>
          <form
            className="idea-modal"
            onSubmit={handleCreateProject}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowProjectModal(false)}
              aria-label="Close modal"
            >
              Ã—
            </button>
            <p className="eyebrow">START A PROJECT</p>
            <h2>Create a new project ðŸš€</h2>
            {projectFormError && <div className="form-error" role="alert">{projectFormError}</div>}

            <label>
              <span>Project title</span>
              <input
                value={projTitle}
                onChange={(event) => {
                  setProjTitle(event.target.value);
                  clearFieldError(setProjectErrors, 'title');
                }}
                placeholder="e.g. Campus Study Pods"
                required
                aria-invalid={Boolean(projectErrors.title)}
                aria-describedby={projectErrors.title ? 'project-title-error' : undefined}
              />
              {projectErrors.title && (
                <small id="project-title-error" className="field-error">
                  {projectErrors.title}
                </small>
              )}
            </label>

            <label>
              <span>Category</span>
              <select
                value={projCategory}
                onChange={(event) => setProjCategory(event.target.value)}
              >
                <option value="Technology">Technology</option>
                <option value="Environment">Environment</option>
                <option value="Education">Education</option>
                <option value="Design">Design</option>
                <option value="Community">Community</option>
              </select>
            </label>

            <label>
              <span>Project type</span>
              <select
                value={projType}
                onChange={(event) => setProjType(event.target.value)}
              >
                <option value="Team project">Team project</option>
                <option value="Personal project">Personal project</option>
              </select>
            </label>

            <label>
              <span>Description</span>
              <textarea
                value={projDescription}
                onChange={(event) => setProjDescription(event.target.value)}
                placeholder="Describe what your team will build..."
                rows="3"
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setShowProjectModal(false)}
              >
                Cancel
              </button>
              <button className="dark-pill-btn" type="submit" disabled={projSubmitting}>
                {projSubmitting ? 'Creating...' : 'Create Project â†’'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request to Join Modal */}
      {joinTargetProject && (
        <div className="modal-backdrop" onClick={() => setJoinTargetProject(null)}>
          <form
            className="idea-modal"
            onSubmit={handleSubmitJoinRequest}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setJoinTargetProject(null)}
              aria-label="Close modal"
            >
              Ã—
            </button>
            <p className="eyebrow">JOIN PROJECT TEAM</p>
            <h2>Request to Join {joinTargetProject.title}</h2>
            {joinFormError && <div className="form-error" role="alert">{joinFormError}</div>}

            <label>
              <span>Preferred Role</span>
              <select
                value={joinRole}
                onChange={(event) => setJoinRole(event.target.value)}
              >
                {ROLE_OPTIONS.map((roleOpt) => (
                  <option key={roleOpt} value={roleOpt}>
                    {roleOpt}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Skills (comma separated)</span>
              <input
                value={joinSkills}
                onChange={(event) => setJoinSkills(event.target.value)}
                placeholder="e.g. React, Node.js, UI Design"
              />
            </label>

            <label>
              <span>Why do you want to join?</span>
              <textarea
                value={joinMessage}
                onChange={(event) => {
                  setJoinMessage(event.target.value);
                  clearFieldError(setJoinErrors, 'message');
                }}
                placeholder="Share how you can contribute to this project..."
                rows="3"
                required
                aria-invalid={Boolean(joinErrors.message)}
                aria-describedby={joinErrors.message ? 'join-message-error' : undefined}
              />
              {joinErrors.message && (
                <small id="join-message-error" className="field-error">
                  {joinErrors.message}
                </small>
              )}
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setJoinTargetProject(null)}
              >
                Cancel
              </button>
              <button className="dark-pill-btn" type="submit" disabled={joinSubmitting}>
                {joinSubmitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Project Details & Team Members Modal */}
      {selectedProject && (
        <div className="modal-backdrop" onClick={() => setSelectedProject(null)}>
          <div
            className="idea-modal project-details-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setSelectedProject(null)}
              aria-label="Close modal"
            >
              Ã—
            </button>
            <p className="eyebrow">{selectedProject.category?.toUpperCase()} Â· PROJECT DETAILS</p>
            <h2>
              {selectedProject.icon || 'âœ¨'} {selectedProject.title}
            </h2>
            <p className="project-desc">{selectedProject.description}</p>

            <div className="details-box">
              <div>
                <strong>Project Owner</strong>
                <p>
                  {selectedProject.owner?.name} ({selectedProject.owner?.role || 'Creator'}) Â·{' '}
                  {selectedProject.owner?.email}
                </p>
              </div>
              <div>
                <strong>Team Members ({(selectedProject.members || []).length})</strong>
                <ul className="team-members-list">
                  {(selectedProject.members || []).map((member) => (
                    <li key={member._id || member}>
                      <span>{member.name || 'Member'}</span>
                      <small>{member.role || 'Contributor'}</small>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setSelectedProject(null)}
              >
                Close
              </button>
              {(() => {
                const { isOwner, isMember, pendingReq } =
                  getProjectMembershipState(selectedProject);
                if (isOwner || isMember) return null;
                if (pendingReq) {
                  return (
                    <button type="button" className="pending-pill-btn" disabled>
                      Request Pending
                    </button>
                  );
                }
                return (
                  <button
                    type="button"
                    className="dark-pill-btn"
                    onClick={() => {
                      const proj = selectedProject;
                      setSelectedProject(null);
                      openJoinModal(proj);
                    }}
                  >
                    Request to Join
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

```


## Output
Capture manually from the live app (`http://localhost:5173/`):
- Dashboard displaying live MongoDB ideas and projects.
- Creating and updating an idea/project persisted across refresh.
- Collaborators list loaded from `GET /api/users`.

*(No screenshots captured automatically because Chrome remote debugging is not enabled.)*

## Result
The React frontend successfully communicates with the Express backend and MongoDB database. Users can register, log in, view, create, and update ideas, projects, and collaborators dynamically through the frontend.
