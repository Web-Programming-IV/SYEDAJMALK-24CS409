# EXP 3 – Building the Frontend with React

## Aim
To build the responsive **IdeaSpace** dashboard in React + Vite with reusable UI sections, search, category filtering, voting, and project management views.

## Algorithm
1. Configure `client/index.html` and global styles in `client/src/index.css`.
2. Build the React components and state management in `client/src/App.jsx`.
3. Connect API calls through `client/src/api.js`.
4. Style the dashboard and responsive layouts in `client/src/App.css`.

## Software Required
- React 19 & Vite
- HTML5 & CSS3
- JavaScript (ES Modules)

## Program
**File 1: `client/src/api.js`**

```javascript
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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

  voteIdea: (id, token) =>
    request(`/ideas/${id}/vote`, { method: 'PUT' }, token),
};

```

**File 2: `client/src/App.jsx`**

```jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { api } from './api';
import IdeaCard from './components/IdeaCard';
import ProjectCard from './components/ProjectCard';

const TOKEN_KEY = 'ideaspace_token';

function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

const initialIdeas = [
  {
    id: 1,
    title: 'Smart Campus Assistant',
    category: 'Technology',
    description: 'A smart platform to simplify everyday campus activities.',
    author: 'Arun Kumar',
    votes: 128,
    status: 'Trending',
    color: 'lavender',
    icon: 'ðŸŽ“',
  },
  {
    id: 2,
    title: 'EcoTrack',
    category: 'Environment',
    description: 'Track personal carbon footprints and encourage sustainable living.',
    author: 'Priya S',
    votes: 96,
    status: 'Popular',
    color: 'mint',
    icon: 'ðŸŒ±',
  },
  {
    id: 3,
    title: 'SkillConnect',
    category: 'Education',
    description: 'Connect students with mentors and learning opportunities.',
    author: 'Rahul M',
    votes: 74,
    status: 'New',
    color: 'peach',
    icon: 'ðŸ’¡',
  },
];

const collaboratorsList = [
  { id: 1, name: 'Arun Kumar', role: 'Full-Stack Developer', initials: 'AK', color: 'lavender', projects: 4 },
  { id: 2, name: 'Priya S', role: 'Sustainability Lead', initials: 'PS', color: 'mint', projects: 3 },
  { id: 3, name: 'Rahul M', role: 'UI/UX Designer', initials: 'RM', color: 'peach', projects: 5 },
  { id: 4, name: 'Maya Lin', role: 'Product Strategist', initials: 'ML', color: 'rose', projects: 2 },
];

const messagesList = [
  {
    id: 1,
    sender: 'Arun Kumar',
    initials: 'AK',
    time: '10m ago',
    subject: 'Updated API schema for Smart Campus Assistant',
    preview: 'Hey Alex, I pushed the latest draft for the campus schedule endpoints. Would love your thoughts!',
    unread: true,
  },
  {
    id: 2,
    sender: 'Priya S',
    initials: 'PS',
    time: '1h ago',
    subject: 'EcoTrack milestone review',
    preview: 'Our carbon calculator prototype is ready for testing with the student group this Friday.',
    unread: true,
  },
  {
    id: 3,
    sender: 'Rahul M',
    initials: 'RM',
    time: '3h ago',
    subject: 'Mentor onboarding flow for SkillConnect',
    preview: 'Shared the new calm wireframes in the workspace. Let me know if the spacing feels right.',
    unread: true,
  },
];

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
  const [ideas, setIdeas] = useState(initialIdeas);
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
        const [projRes, sentRes, receivedRes, ideasRes] = await Promise.all([
          api.getProjects(activeToken),
          api.getSentJoinRequests(activeToken),
          api.getReceivedJoinRequests(activeToken),
          api.getIdeas(activeToken),
        ]);
        setProjects(projRes.projects || []);
        setSentRequests(sentRes.requests || []);
        setReceivedRequests(receivedRes.requests || []);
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
              {collaboratorsList.map((member) => (
                <article className="collaborator-card" key={member.id}>
                  <div className={`collab-avatar ${member.color}`}>{member.initials}</div>
                  <h3>{member.name}</h3>
                  <p>{member.role}</p>
                  <span className="collab-projects">{member.projects} active projects</span>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeMenu === 'Messages' && (
          <section className="subpage-section">
            <div className="subpage-header">
              <div>
                <p className="eyebrow">INBOX</p>
                <h1>Messages</h1>
                <p className="welcome-description">
                  You have 3 unread updates from your project collaborators.
                </p>
              </div>
            </div>

            <div className="messages-panel">
              {messagesList.map((msg) => (
                <article className="message-card" key={msg.id}>
                  <div className="avatar">{msg.initials}</div>
                  <div className="message-body">
                    <div className="message-top">
                      <strong>{msg.sender}</strong>
                      <small>{msg.time}</small>
                    </div>
                    <h3>{msg.subject}</h3>
                    <p>{msg.preview}</p>
                  </div>
                  {msg.unread && <span className="unread-pill">New</span>}
                </article>
              ))}
            </div>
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

**File 3: `client/src/App.css`**

```css
:root {
  --bg-page: #f7f6f2;
  --bg-surface: #ffffff;
  --bg-soft: #f2f1ec;
  --ink-primary: #14161f;
  --ink-secondary: #565a69;
  --ink-muted: #8a8f9e;
  --accent-warm: #e66b3b;
  --accent-soft: #fff2eb;
  --border-soft: #e8e6df;
  --border-strong: #d7d4ca;
  --lavender-bg: #f1ecff;
  --lavender-text: #6a4cd0;
  --mint-bg: #e8f7ef;
  --mint-text: #1f8d59;
  --peach-bg: #fff1e6;
  --peach-text: #d66534;
  --pink-bg: #ffeff5;
  --pink-text: #d64579;
  --yellow-bg: #fff8df;
  --yellow-text: #b87e12;
  --shadow-card: 0 12px 32px rgba(20, 22, 31, 0.05);
  --shadow-hover: 0 18px 40px rgba(20, 22, 31, 0.09);
  --shadow-pill: 0 10px 30px rgba(20, 22, 31, 0.08);
  --radius-lg: 22px;
  --radius-md: 16px;
  --radius-sm: 12px;
}

h1,
h2,
h3,
.nav-brand {
  font-family: 'Plus Jakarta Sans', 'DM Sans', sans-serif;
}

.app-shell {
  min-height: 100vh;
  background: var(--bg-page);
  color: var(--ink-primary);
}

/* Floating Centered Pill Navigation */
.floating-nav-wrap {
  position: fixed;
  top: 22px;
  left: 0;
  right: 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 20px;
  pointer-events: none;
}

.floating-nav {
  pointer-events: auto;
  width: 100%;
  max-width: 920px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 999px;
  padding: 7px 8px 7px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-shadow: var(--shadow-pill);
}

.nav-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: transparent;
  color: var(--ink-primary);
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  flex-shrink: 0;
}

.nav-brand-mark {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: linear-gradient(135deg, #f07b47 0%, #e0532c 100%);
  color: #ffffff;
  display: grid;
  place-items: center;
  font-size: 0.8rem;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-link {
  border: none;
  background: transparent;
  color: var(--ink-secondary);
  font-size: 0.86rem;
  font-weight: 500;
  padding: 8px 13px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background 0.2s ease, color 0.2s ease;
  white-space: nowrap;
}

.nav-link:hover {
  color: var(--ink-primary);
  background: var(--bg-soft);
}

.nav-link.active {
  color: var(--ink-primary);
  background: var(--bg-soft);
  font-weight: 700;
}

.nav-badge {
  background: var(--ink-primary);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.nav-cta,
.dark-pill-btn {
  border: none;
  border-radius: 999px;
  background: var(--ink-primary);
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 10px 20px;
  transition: transform 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
  white-space: nowrap;
}

.nav-cta:hover,
.dark-pill-btn:hover {
  background: #262938;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(20, 22, 31, 0.2);
}

.nav-mobile-toggle {
  display: none;
  border: none;
  background: var(--bg-soft);
  color: var(--ink-primary);
  width: 38px;
  height: 38px;
  border-radius: 999px;
  font-size: 1.1rem;
}

.mobile-dropdown {
  pointer-events: auto;
  margin-top: 10px;
  width: 100%;
  max-width: 920px;
  background: rgba(255, 255, 255, 0.97);
  backdrop-filter: blur(14px);
  border-radius: 20px;
  padding: 10px;
  box-shadow: var(--shadow-pill);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mobile-nav-link {
  border: none;
  background: transparent;
  color: var(--ink-secondary);
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 0.92rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
}

.mobile-nav-link.active {
  background: var(--bg-soft);
  color: var(--ink-primary);
}

/* Scenic Hero (Haven Aesthetic) */
.scenic-hero {
  position: relative;
  min-height: 92vh;
  background-image: url('/hero-meadow.jpg');
  background-size: cover;
  background-position: center bottom;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 120px 24px 80px;
  text-align: center;
  overflow: hidden;
}

.scenic-banner {
  position: relative;
  height: 156px;
  background-image: url('/hero-meadow.jpg');
  background-size: cover;
  background-position: center 22%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0 24px 20px;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    rgba(232, 239, 245, 0.42) 0%,
    rgba(255, 255, 255, 0.16) 48%,
    rgba(20, 22, 31, 0.12) 100%
  );
  pointer-events: none;
}

.hero-content {
  position: relative;
  z-index: 1;
  max-width: 720px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  margin-top: -36px;
}

.hero-pill,
.breadcrumb-pill {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.8);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-primary);
  box-shadow: 0 4px 16px rgba(20, 22, 31, 0.06);
}

.breadcrumb-pill span {
  color: var(--ink-muted);
}

.hero-content h1 {
  font-size: clamp(2.6rem, 6vw, 4.4rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1.06;
  color: #161822;
}

.hero-subtitle {
  font-size: clamp(1rem, 1.4vw, 1.15rem);
  line-height: 1.55;
  color: #242736;
  font-weight: 500;
}

.hero-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.hero-primary-btn {
  border: none;
  border-radius: 999px;
  background: #ffffff;
  color: var(--ink-primary);
  font-size: 0.94rem;
  font-weight: 700;
  padding: 13px 26px;
  box-shadow: 0 12px 28px rgba(20, 22, 31, 0.14);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.hero-primary-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 16px 34px rgba(20, 22, 31, 0.2);
}

.hero-secondary-btn {
  border: none;
  background: transparent;
  color: #161822;
  font-size: 0.94rem;
  font-weight: 600;
  padding: 10px 14px;
  border-radius: 999px;
  transition: background 0.2s ease;
}

.hero-secondary-btn:hover {
  background: rgba(255, 255, 255, 0.45);
}

.scroll-pill {
  position: absolute;
  bottom: 26px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(20, 22, 31, 0.42);
  backdrop-filter: blur(10px);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  padding: 8px 16px;
  border-radius: 999px;
  transition: background 0.2s ease, transform 0.2s ease;
}

.scroll-pill:hover {
  background: rgba(20, 22, 31, 0.65);
  transform: translateX(-50%) translateY(-2px);
}

/* Workspace Container */
.workspace-container {
  max-width: 1220px;
  margin: 0 auto;
  padding: 36px 28px 44px;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.workspace-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 14px 20px;
  box-shadow: var(--shadow-card);
}

.workspace-identity {
  display: flex;
  align-items: center;
  gap: 12px;
}

.workspace-identity strong {
  display: block;
  font-size: 0.95rem;
  font-weight: 700;
}

.workspace-identity small {
  color: var(--ink-secondary);
  font-size: 0.8rem;
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #2b2f42 0%, #14161f 100%);
  color: #ffffff;
  font-weight: 700;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-page);
  border: 1px solid var(--border-soft);
  border-radius: 999px;
  padding: 8px 14px;
  min-width: 260px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.search-box:focus-within {
  border-color: var(--ink-primary);
  box-shadow: 0 0 0 3px rgba(20, 22, 31, 0.08);
}

.search-icon {
  color: var(--ink-muted);
}

.search-box input {
  border: none;
  outline: none;
  background: transparent;
  color: var(--ink-primary);
  font-size: 0.88rem;
  flex: 1;
  min-width: 0;
}

.search-box kbd {
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--ink-muted);
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: 6px;
  padding: 2px 6px;
}

.notification-button {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  border: 1px solid var(--border-soft);
  background: var(--bg-page);
  display: grid;
  place-items: center;
  font-size: 1rem;
  transition: background 0.2s ease;
}

.notification-button:hover {
  background: var(--bg-soft);
}

.notification-dot {
  position: absolute;
  top: 8px;
  right: 9px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent-warm);
  border: 2px solid #ffffff;
}

/* Stats Grid */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.stat-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 20px 22px;
  box-shadow: var(--shadow-card);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-hover);
}

.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--ink-secondary);
  margin-bottom: 14px;
}

.stat-icon {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 1.05rem;
}

.pink-icon {
  background: var(--pink-bg);
  color: var(--pink-text);
}

.purple-icon {
  background: var(--lavender-bg);
  color: var(--lavender-text);
}

.peach-icon {
  background: var(--peach-bg);
  color: var(--peach-text);
}

.yellow-icon {
  background: var(--yellow-bg);
  color: var(--yellow-text);
}

.stat-card h2 {
  font-size: 1.95rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  margin-bottom: 6px;
}

.stat-card p {
  font-size: 0.82rem;
  color: var(--ink-secondary);
}

.positive {
  color: var(--mint-text);
  font-weight: 700;
}

/* Content Grid */
.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr);
  gap: 24px;
  align-items: start;
}

.ideas-panel,
.progress-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 24px;
  box-shadow: var(--shadow-card);
}

.eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--accent-warm);
  margin-bottom: 6px;
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.section-heading h2 {
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.section-heading h2 span {
  color: var(--accent-warm);
}

.text-button {
  border: none;
  background: transparent;
  color: var(--ink-primary);
  font-weight: 700;
  font-size: 0.86rem;
  padding: 6px 12px;
  border-radius: 999px;
  transition: background 0.2s ease;
}

.text-button:hover {
  background: var(--bg-soft);
}

.more-button {
  color: var(--ink-muted);
  font-size: 0.85rem;
}

/* Idea Cards */
.idea-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.idea-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-soft);
  background: #fcfcfa;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.idea-card:hover {
  transform: translateY(-2px);
  border-color: var(--border-strong);
  box-shadow: 0 10px 24px rgba(20, 22, 31, 0.06);
}

.idea-art {
  width: 54px;
  height: 54px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  font-size: 1.5rem;
  flex-shrink: 0;
}

.idea-art.lavender {
  background: var(--lavender-bg);
}

.idea-art.mint {
  background: var(--mint-bg);
}

.idea-art.peach {
  background: var(--peach-bg);
}

.idea-art.rose,
.idea-art.pink {
  background: var(--pink-bg);
}

.idea-info {
  flex: 1;
  min-width: 0;
}

.idea-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.idea-category {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-secondary);
}

.idea-status {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--peach-bg);
  color: var(--peach-text);
}

.idea-status.status-popular {
  background: var(--mint-bg);
  color: var(--mint-text);
}

.idea-status.status-new {
  background: var(--lavender-bg);
  color: var(--lavender-text);
}

.idea-info h3 {
  font-size: 1.05rem;
  font-weight: 700;
  margin-bottom: 4px;
}

.idea-info p {
  font-size: 0.88rem;
  color: var(--ink-secondary);
  line-height: 1.5;
  margin-bottom: 12px;
}

.idea-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.idea-author {
  font-size: 0.82rem;
  color: var(--ink-muted);
  font-weight: 500;
}

.vote-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--ink-primary);
  font-size: 0.82rem;
  font-weight: 600;
  transition: all 0.2s ease;
}

.vote-button:hover:not(:disabled) {
  background: var(--ink-primary);
  border-color: var(--ink-primary);
  color: #ffffff;
}

.vote-button.voted {
  background: var(--accent-soft);
  border-color: #f3c4ae;
  color: var(--accent-warm);
  cursor: default;
}

.voted-tag {
  font-size: 0.72rem;
  font-weight: 700;
}

.empty-state {
  text-align: center;
  padding: 36px 16px;
  color: var(--ink-secondary);
}

.empty-state span {
  font-size: 2rem;
  display: block;
  margin-bottom: 8px;
}

/* Right Column */
.right-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.project-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-soft);
}

.project-item:last-of-type {
  border-bottom: none;
  margin-bottom: 12px;
}

.project-symbol {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 1.25rem;
  flex-shrink: 0;
}

.symbol-pink {
  background: var(--pink-bg);
}

.symbol-purple {
  background: var(--lavender-bg);
}

.symbol-mint {
  background: var(--mint-bg);
}

.project-detail {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.project-detail strong {
  font-size: 0.94rem;
  font-weight: 700;
}

.project-detail small {
  font-size: 0.78rem;
  color: var(--ink-secondary);
  margin-bottom: 6px;
}

.progress-track {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: var(--bg-soft);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
}

.fill-pink {
  background: linear-gradient(90deg, #f388b0 0%, #d64579 100%);
}

.fill-purple {
  background: linear-gradient(90deg, #a78bfa 0%, #6a4cd0 100%);
}

.fill-mint {
  background: linear-gradient(90deg, #52d69a 0%, #1f8d59 100%);
}

.progress-number {
  font-size: 0.88rem;
  font-weight: 700;
}

.outline-button {
  width: 100%;
  padding: 11px 16px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--ink-primary);
  font-size: 0.86rem;
  font-weight: 700;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.outline-button:hover {
  background: var(--bg-soft);
  border-color: var(--ink-primary);
}

/* Inspiration Card */
.inspiration-card {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-lg);
  padding: 26px 24px;
  background: linear-gradient(145deg, #1b1e2b 0%, #2c3144 100%);
  color: #ffffff;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.inspiration-card .sparkle {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.14);
  color: #ffd6a5;
  display: grid;
  place-items: center;
}

.inspiration-card .eyebrow {
  color: #ffb997;
}

.inspiration-card h2 {
  font-size: 1.2rem;
  font-weight: 800;
  line-height: 1.3;
}

.inspiration-card p:not(.eyebrow) {
  font-size: 0.88rem;
  color: rgba(255, 255, 255, 0.78);
  line-height: 1.5;
}

.inspiration-card button {
  align-self: flex-start;
  margin-top: 6px;
  border: none;
  border-radius: 999px;
  padding: 10px 18px;
  background: #ffffff;
  color: var(--ink-primary);
  font-weight: 700;
  font-size: 0.85rem;
  transition: transform 0.2s ease;
}

.inspiration-card button:hover {
  transform: translateY(-2px);
}

/* Subpages */
.subpage-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.subpage-header h1 {
  font-size: clamp(1.7rem, 2.5vw, 2.2rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  margin-bottom: 6px;
}

.welcome-description {
  color: var(--ink-secondary);
  font-size: 0.96rem;
}

.filter-pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-pill {
  border: 1px solid var(--border-soft);
  background: var(--bg-surface);
  color: var(--ink-secondary);
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 0.84rem;
  font-weight: 600;
  transition: all 0.2s ease;
}

.filter-pill.active {
  background: var(--ink-primary);
  border-color: var(--ink-primary);
  color: #ffffff;
}

.projects-grid,
.collaborators-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.project-card,
.collaborator-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 22px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.project-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.project-badge {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--bg-soft);
  color: var(--ink-primary);
}

.project-desc {
  font-size: 0.88rem;
  color: var(--ink-secondary);
  line-height: 1.5;
  flex: 1;
}

.project-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.82rem;
  color: var(--ink-secondary);
}

.collaborator-card {
  align-items: center;
  text-align: center;
}

.collab-avatar {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 1.1rem;
}

.collab-avatar.lavender {
  background: var(--lavender-bg);
  color: var(--lavender-text);
}

.collab-avatar.mint {
  background: var(--mint-bg);
  color: var(--mint-text);
}

.collab-avatar.peach {
  background: var(--peach-bg);
  color: var(--peach-text);
}

.collab-avatar.rose {
  background: var(--pink-bg);
  color: var(--pink-text);
}

.collaborator-card p {
  font-size: 0.86rem;
  color: var(--ink-secondary);
}

.collab-projects {
  font-size: 0.78rem;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--bg-page);
  border: 1px solid var(--border-soft);
}

.messages-panel,
.settings-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 20px 24px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.message-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-soft);
  background: #fcfcfa;
}

.message-body {
  flex: 1;
  min-width: 0;
}

.message-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.message-top small {
  color: var(--ink-muted);
  font-size: 0.78rem;
}

.message-body h3 {
  font-size: 0.98rem;
  margin-bottom: 4px;
}

.message-body p {
  font-size: 0.86rem;
  color: var(--ink-secondary);
  line-height: 1.45;
}

.unread-pill,
.settings-chip {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-warm);
  flex-shrink: 0;
}

.settings-row,
.settings-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 4px;
  border-bottom: 1px solid var(--border-soft);
}

.settings-toggle:last-child {
  border-bottom: none;
}

.settings-row p,
.settings-toggle p {
  font-size: 0.85rem;
  color: var(--ink-secondary);
  margin-top: 2px;
}

.settings-toggle input[type='checkbox'] {
  width: 20px;
  height: 20px;
  accent-color: var(--ink-primary);
  cursor: pointer;
}

/* Footer */
.footer {
  padding-top: 14px;
  border-top: 1px solid var(--border-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 0.84rem;
  color: var(--ink-muted);
}

/* Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(20, 22, 31, 0.42);
  backdrop-filter: blur(5px);
  display: grid;
  place-items: center;
  padding: 20px;
  z-index: 70;
}

.idea-modal {
  position: relative;
  width: 100%;
  max-width: 480px;
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 28px;
  box-shadow: 0 24px 60px rgba(20, 22, 31, 0.22);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-close {
  position: absolute;
  top: 18px;
  right: 18px;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid var(--border-soft);
  background: var(--bg-page);
  color: var(--ink-primary);
  font-size: 1.3rem;
  line-height: 1;
  display: grid;
  place-items: center;
}

.idea-modal h2 {
  font-size: 1.4rem;
  font-weight: 800;
}

.idea-modal label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.86rem;
  font-weight: 700;
}

.idea-modal input,
.idea-modal select,
.idea-modal textarea {
  width: 100%;
  padding: 11px 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fcfcfa;
  color: var(--ink-primary);
  font-size: 0.92rem;
  outline: none;
}

.idea-modal input:focus,
.idea-modal select:focus,
.idea-modal textarea:focus {
  border-color: var(--ink-primary);
  box-shadow: 0 0 0 3px rgba(20, 22, 31, 0.08);
}

.idea-modal [aria-invalid='true'],
.login-card [aria-invalid='true'] {
  border-color: #be123c;
  box-shadow: 0 0 0 3px rgba(190, 18, 60, 0.1);
}

.field-error {
  color: #be123c;
  font-size: 0.78rem;
  font-weight: 600;
}

.form-error {
  padding: 10px 12px;
  border: 1px solid #fecdd3;
  border-radius: 10px;
  background: #fff1f2;
  color: #be123c;
  font-size: 0.84rem;
  font-weight: 600;
}

.modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.modal-actions .outline-button {
  width: auto;
}

/* Responsive */
@media (max-width: 1024px) {
  .nav-links {
    display: none;
  }

  .nav-mobile-toggle {
    display: grid;
    place-items: center;
  }

  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .content-grid {
    grid-template-columns: 1fr;
  }

  .projects-grid,
  .collaborators-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .workspace-container {
    padding: 22px 16px 32px;
  }

  .stats-grid,
  .projects-grid,
  .collaborators-grid {
    grid-template-columns: 1fr;
  }

  .topbar-actions {
    width: 100%;
  }

  .search-box {
    min-width: 0;
    flex: 1;
  }

  .search-box kbd {
    display: none;
  }

  .idea-card {
    flex-direction: column;
  }
}

/* Login Page (Haven Aesthetic) */
.login-page {
  position: relative;
  min-height: 100vh;
  background-image: url('/hero-meadow.jpg');
  background-size: cover;
  background-position: center bottom;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 110px 20px 48px;
}

.login-nav {
  max-width: 720px;
}

.login-nav-tagline {
  font-size: 0.85rem;
  color: var(--ink-secondary);
  font-weight: 500;
}

.login-container {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 440px;
  margin: 0 auto;
}

.login-card {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 26px;
  padding: 34px 32px;
  box-shadow: 0 24px 60px rgba(20, 22, 31, 0.14);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.login-card .hero-pill {
  align-self: flex-start;
}

.login-card h1 {
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
  color: var(--ink-primary);
}

.login-subtitle {
  font-size: 0.92rem;
  color: var(--ink-secondary);
  line-height: 1.5;
  margin-bottom: 4px;
}

.login-error {
  padding: 10px 14px;
  border-radius: 12px;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #be123c;
  font-size: 0.85rem;
  font-weight: 600;
}

.login-card > label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink-primary);
}

.login-card input[type='email'],
.login-card input[type='password'],
.login-card input[type='text'] {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--ink-primary);
  font-size: 0.92rem;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.login-card input:focus {
  border-color: var(--ink-primary);
  box-shadow: 0 0 0 3px rgba(20, 22, 31, 0.08);
}

.password-field {
  position: relative;
  display: flex;
  align-items: center;
}

.password-field input {
  padding-right: 64px;
}

.password-toggle {
  position: absolute;
  right: 10px;
  border: none;
  background: var(--bg-soft);
  color: var(--ink-secondary);
  font-size: 0.76rem;
  font-weight: 700;
  padding: 5px 10px;
  border-radius: 8px;
}

.password-toggle:hover {
  color: var(--ink-primary);
}

.login-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.remember-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.84rem;
  color: var(--ink-secondary);
  cursor: pointer;
}

.remember-check input {
  width: 16px;
  height: 16px;
  accent-color: var(--ink-primary);
}

.demo-hint {
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.login-submit {
  width: 100%;
  padding: 13px 20px;
  font-size: 0.94rem;
  margin-top: 4px;
}

.logout-pill-btn {
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: var(--bg-surface);
  color: var(--ink-secondary);
  font-size: 0.84rem;
  font-weight: 600;
  padding: 9px 16px;
  transition: background 0.2s ease, color 0.2s ease;
}

.logout-pill-btn:hover {
  background: var(--bg-soft);
  color: var(--ink-primary);
}

@media (max-width: 640px) {
  .login-nav-tagline {
    display: none;
  }

  .login-card {
    padding: 26px 22px;
  }
}

/* Join Request & Approval System Styles */
.toast-banner {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 90;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  border-radius: 14px;
  background: var(--ink-primary);
  color: #ffffff;
  font-size: 0.88rem;
  font-weight: 600;
  box-shadow: 0 14px 34px rgba(20, 22, 31, 0.24);
}

.toast-banner.toast-success {
  background: #176c45;
}

.toast-banner.toast-error {
  background: #be123c;
}

.toast-banner button {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 1.15rem;
  line-height: 1;
}

.auth-tabs {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: var(--bg-soft);
  align-self: flex-start;
}

.auth-tab {
  border: none;
  background: transparent;
  color: var(--ink-secondary);
  font-size: 0.8rem;
  font-weight: 700;
  padding: 6px 14px;
  border-radius: 999px;
}

.auth-tab.active {
  background: #ffffff;
  color: var(--ink-primary);
  box-shadow: 0 2px 8px rgba(20, 22, 31, 0.08);
}

.subpage-header-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.project-section-block {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.subsection-title {
  font-size: 1.08rem;
  font-weight: 800;
  color: var(--ink-primary);
}

.empty-card {
  background: var(--bg-surface);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
  padding: 20px;
  color: var(--ink-secondary);
  font-size: 0.9rem;
}

.project-owner-line {
  font-size: 0.82rem;
  color: var(--ink-secondary);
}

.project-card-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
  flex-wrap: wrap;
}

.project-card-actions .outline-button {
  width: auto;
  flex: 1;
}

.pending-pill-btn {
  border: 1px solid #f3d19e;
  border-radius: 999px;
  background: var(--yellow-bg);
  color: var(--yellow-text);
  font-size: 0.82rem;
  font-weight: 700;
  padding: 9px 16px;
  cursor: default;
}

.joined-badge {
  font-size: 0.8rem;
  font-weight: 700;
  padding: 7px 14px;
  border-radius: 999px;
  background: var(--mint-bg);
  color: var(--mint-text);
}

.project-link-title {
  border: none;
  background: transparent;
  padding: 0;
  text-align: left;
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--ink-primary);
}

.project-link-title:hover {
  text-decoration: underline;
}

.project-inline-action {
  margin-top: 6px;
}

.inline-join-link {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent-warm);
}

.inline-pending {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--yellow-text);
}

.requests-list-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.request-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  padding: 20px 22px;
  box-shadow: var(--shadow-card);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.request-card-main {
  flex: 1;
  min-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.request-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.applicant-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.applicant-sub {
  color: var(--ink-secondary);
  font-size: 0.8rem;
}

.request-meta {
  font-size: 0.84rem;
  color: var(--ink-secondary);
}

.request-message {
  font-size: 0.9rem;
  color: var(--ink-primary);
  line-height: 1.5;
}

.skill-tags {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.skill-tag {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--bg-soft);
  color: var(--ink-primary);
}

.status-pill {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 999px;
}

.status-pill.status-pending {
  background: var(--yellow-bg);
  color: var(--yellow-text);
}

.status-pill.status-accepted {
  background: var(--mint-bg);
  color: var(--mint-text);
}

.status-pill.status-rejected {
  background: #fff1f2;
  color: #be123c;
}

.request-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.request-actions .outline-button {
  width: auto;
}

.reject-pill-btn {
  border: 1px solid #fecdd3;
  border-radius: 999px;
  background: #fff1f2;
  color: #be123c;
  font-size: 0.84rem;
  font-weight: 700;
  padding: 10px 18px;
  transition: background 0.2s ease;
}

.reject-pill-btn:hover:not(:disabled) {
  background: #ffe4e6;
}

.details-box {
  background: var(--bg-page);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-md);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.details-box p {
  font-size: 0.86rem;
  color: var(--ink-secondary);
  margin-top: 4px;
}

.team-members-list {
  list-style: none;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.team-members-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.86rem;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--bg-surface);
  border: 1px solid var(--border-soft);
}

.team-members-list small {
  color: var(--ink-secondary);
}

```

**File 4: `client/src/index.css`**

```css

@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  min-width: 320px;
  min-height: 100%;
}

body {
  min-width: 320px;
  min-height: 100vh;
  font-family: 'DM Sans', sans-serif;
  background: #fff9fa;
  color: #302b35;
}

#root {
  width: 100%;
  min-height: 100vh;
}

button,
input,
textarea,
select {
  font: inherit;
}

button {
  cursor: pointer;
}

```


## Output
- `Screenshots/Screenshot 2026-12-21 123509.png`
- `Screenshots/Screenshot 2026-12-21 123529.png`
- `Screenshots/Screenshot 2026-12-21 123550.png`

## Result
The responsive IdeaSpace React frontend was successfully built and rendered at `http://localhost:5173`.
