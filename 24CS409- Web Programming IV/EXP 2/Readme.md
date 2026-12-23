# EXP 2 – Building REST APIs with Express.js and MongoDB

## Aim
To design and implement RESTful APIs using Express.js and MongoDB (Mongoose) for **IdeaSpace** (users, ideas, projects, and join requests).

## Algorithm
1. Define Mongoose schemas in `server/models/` (`User.js`, `Idea.js`, `Project.js`, `JoinRequest.js`).
2. Create Express routers in `server/routes/` for `/api/auth`, `/api/ideas`, `/api/projects`, and `/api/join-requests`.
3. Connect to MongoDB and seed initial data via `server/seed.js`.
4. Test CRUD and status endpoints on `http://localhost:5000/api`.

## Software Required
- Node.js & Express.js
- MongoDB & Mongoose
- CORS & dotenv
- PowerShell / Postman

## Program
**File 1: `server/server.js`**

```javascript
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const joinRequestRoutes = require('./routes/joinRequests');
const ideaRoutes = require('./routes/ideas');
const seedInitialData = require('./seed');

const app = express();

// Flutter Web and the Vite client use localhost during development.  Native
// Flutter clients do not send an Origin header, so they remain supported.
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const isLocalDevelopmentOrigin = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin is not allowed by CORS.'));
    },
  })
);
app.use(express.json());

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
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/join-requests', joinRequestRoutes);
app.use('/api/ideas', ideaRoutes);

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

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
}

startServer();

```

**File 2: `server/seed.js`**

```javascript
const User = require('./models/User');
const Project = require('./models/Project');
const Idea = require('./models/Idea');
const { hashPassword } = require('./middleware/auth');

async function seedInitialData() {
  const projectCount = await Project.countDocuments();
  const ideaCount = await Idea.countDocuments();
  if (projectCount > 0 && ideaCount > 0) return;

  let alex = await User.findOne({ email: 'alex@ideaspace.dev' });
  if (!alex) {
    alex = await User.create({
      name: 'Alex Morgan',
      email: 'alex@ideaspace.dev',
      passwordHash: hashPassword('ideaspace123'),
      role: 'Creative Member',
    });
  }

  let arun = await User.findOne({ email: 'arun@ideaspace.dev' });
  if (!arun) {
    arun = await User.create({
      name: 'Arun Kumar',
      email: 'arun@ideaspace.dev',
      passwordHash: hashPassword('ideaspace123'),
      role: 'Full-Stack Developer',
    });
  }

  let priya = await User.findOne({ email: 'priya@ideaspace.dev' });
  if (!priya) {
    priya = await User.create({
      name: 'Priya S',
      email: 'priya@ideaspace.dev',
      passwordHash: hashPassword('ideaspace123'),
      role: 'Sustainability Lead',
    });
  }

  if (projectCount === 0) {
    await Project.insertMany([
      {
        title: 'Campus Connect',
        description: 'Centralized hub for student clubs, events, and campus announcements.',
        category: 'Community',
        type: 'Team project',
        icon: 'ðŸŒ¸',
        theme: 'pink',
        status: 'In Progress',
        progress: 75,
        owner: arun._id,
        members: [arun._id],
      },
      {
        title: 'Future Innovators',
        description: 'Weekly showcase and feedback board for early-stage student prototypes.',
        category: 'Education',
        type: 'Personal project',
        icon: 'ðŸš€',
        theme: 'purple',
        status: 'Active',
        progress: 45,
        owner: alex._id,
        members: [alex._id],
      },
      {
        title: 'GreenCycle',
        description: 'Peer-to-peer campus bicycle sharing and sustainability tracker.',
        category: 'Environment',
        type: 'Team project',
        icon: 'ðŸŒ¿',
        theme: 'mint',
        status: 'In Review',
        progress: 60,
        owner: priya._id,
        members: [priya._id],
      },
    ]);
  }

  if (ideaCount === 0) {
    await Idea.insertMany([
      {
        title: 'Smart Campus Assistant',
        category: 'Technology',
        description: 'A smart platform to simplify everyday campus activities.',
        authorName: 'Arun Kumar',
        author: arun._id,
        votes: 128,
        status: 'Trending',
        color: 'lavender',
        icon: 'ðŸŽ“',
      },
      {
        title: 'EcoTrack',
        category: 'Environment',
        description: 'Track personal carbon footprints and encourage sustainable living.',
        authorName: 'Priya S',
        author: priya._id,
        votes: 96,
        status: 'Popular',
        color: 'mint',
        icon: 'ðŸŒ±',
      },
      {
        title: 'SkillConnect',
        category: 'Education',
        description: 'Connect students with mentors and learning opportunities.',
        authorName: 'Rahul M',
        votes: 74,
        status: 'New',
        color: 'peach',
        icon: 'ðŸ’¡',
      },
    ]);
  }

  console.log('Seeded initial IdeaSpace users, projects, and ideas.');
}

module.exports = seedInitialData;

```

**File 3: `server/models/User.js`**

```javascript
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    default: 'Creative Member',
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', userSchema);

```

**File 4: `server/models/Idea.js`**

```javascript
const mongoose = require('mongoose');

const ideaSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    default: 'Technology',
    trim: true,
  },
  description: {
    type: String,
    default: '',
    trim: true,
  },
  authorName: {
    type: String,
    required: true,
    trim: true,
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  votes: {
    type: Number,
    default: 0,
  },
  votedBy: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  status: {
    type: String,
    default: 'New',
  },
  color: {
    type: String,
    default: 'rose',
  },
  icon: {
    type: String,
    default: 'âœ¨',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Idea', ideaSchema);

```

**File 5: `server/models/Project.js`**

```javascript
const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    default: '',
    trim: true,
  },
  category: {
    type: String,
    default: 'Technology',
    trim: true,
  },
  type: {
    type: String,
    default: 'Team project',
  },
  icon: {
    type: String,
    default: 'âœ¨',
  },
  theme: {
    type: String,
    default: 'pink',
  },
  status: {
    type: String,
    default: 'Active',
  },
  progress: {
    type: Number,
    default: 25,
    min: 0,
    max: 100,
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  members: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Project', projectSchema);

```

**File 6: `server/models/JoinRequest.js`**

```javascript
const mongoose = require('mongoose');

const joinRequestSchema = new mongoose.Schema({
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: true,
  },
  applicant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  role: {
    type: String,
    required: true,
    enum: [
      'Frontend Developer',
      'Backend Developer',
      'UI/UX Designer',
      'Tester',
      'Other',
    ],
  },
  skills: {
    type: [String],
    default: [],
  },
  message: {
    type: String,
    required: true,
    trim: true,
  },
  status: {
    type: String,
    enum: ['Pending', 'Accepted', 'Rejected'],
    default: 'Pending',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('JoinRequest', joinRequestSchema);

```

**File 7: `server/routes/ideas.js`**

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

module.exports = router;

```

**File 8: `server/routes/projects.js`**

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

module.exports = router;

```

**File 9: `server/routes/joinRequests.js`**

```javascript
const express = require('express');
const JoinRequest = require('../models/JoinRequest');
const Project = require('../models/Project');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'UI/UX Designer',
  'Tester',
  'Other',
];

// POST /api/join-requests - Submit a join request
router.post('/', requireAuth, async (req, res) => {
  try {
    const { projectId, role, skills, message } = req.body;

    if (!projectId) {
      return res.status(400).json({ success: false, message: 'Project ID is required.' });
    }
    if (!role || !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'Valid preferred role is required.' });
    }
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ success: false, message: 'Please provide a short message explaining why you want to join.' });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    if (project.owner.equals(req.user._id)) {
      return res
        .status(400)
        .json({ success: false, message: 'You cannot request to join your own project.' });
    }

    const isAlreadyMember = project.members.some((memberId) =>
      memberId.equals(req.user._id)
    );
    if (isAlreadyMember) {
      return res
        .status(400)
        .json({ success: false, message: 'You are already a member of this project.' });
    }

    const existingPending = await JoinRequest.findOne({
      project: project._id,
      applicant: req.user._id,
      status: 'Pending',
    });
    if (existingPending) {
      return res
        .status(409)
        .json({ success: false, message: 'You already have a pending request for this project.' });
    }

    const normalizedSkills = Array.isArray(skills)
      ? skills.map((s) => String(s).trim()).filter(Boolean)
      : String(skills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const joinRequest = await JoinRequest.create({
      project: project._id,
      applicant: req.user._id,
      role,
      skills: normalizedSkills,
      message: message.trim(),
      status: 'Pending',
    });

    const populated = await JoinRequest.findById(joinRequest._id)
      .populate({
        path: 'project',
        select: 'title category icon theme owner members',
        populate: { path: 'owner', select: 'name email role' },
      })
      .populate('applicant', 'name email role');

    return res.status(201).json({
      success: true,
      message: 'Join request submitted successfully!',
      joinRequest: populated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/join-requests/sent - Requests sent by logged-in user
router.get('/sent', requireAuth, async (req, res) => {
  try {
    const requests = await JoinRequest.find({ applicant: req.user._id })
      .populate({
        path: 'project',
        select: 'title description category icon theme status progress owner members',
        populate: { path: 'owner', select: 'name email role' },
      })
      .sort({ createdAt: -1 });

    return res.json({ success: true, requests });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/join-requests/received - Requests received for projects owned by logged-in user
router.get('/received', requireAuth, async (req, res) => {
  try {
    const ownedProjects = await Project.find({ owner: req.user._id }).select('_id');
    const ownedProjectIds = ownedProjects.map((p) => p._id);

    const requests = await JoinRequest.find({ project: { $in: ownedProjectIds } })
      .populate('project', 'title category icon theme')
      .populate('applicant', 'name email role')
      .sort({ createdAt: -1 });

    return res.json({ success: true, requests });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/join-requests/:id/accept - Accept a pending request (owner only)
router.put('/:id/accept', requireAuth, async (req, res) => {
  try {
    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return res.status(404).json({ success: false, message: 'Join request not found.' });
    }

    if (joinRequest.status !== 'Pending') {
      return res
        .status(400)
        .json({ success: false, message: 'Only pending requests can be accepted.' });
    }

    const project = await Project.findById(joinRequest.project);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    if (!project.owner.equals(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: 'Only the project owner can accept this request.' });
    }

    joinRequest.status = 'Accepted';
    await joinRequest.save();

    await Project.updateOne(
      { _id: project._id },
      { $addToSet: { members: joinRequest.applicant } }
    );

    const updated = await JoinRequest.findById(joinRequest._id)
      .populate('project', 'title category icon theme')
      .populate('applicant', 'name email role');

    return res.json({
      success: true,
      message: 'Join request accepted and member added to project.',
      joinRequest: updated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/join-requests/:id/reject - Reject a pending request (owner only)
router.put('/:id/reject', requireAuth, async (req, res) => {
  try {
    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return res.status(404).json({ success: false, message: 'Join request not found.' });
    }

    if (joinRequest.status !== 'Pending') {
      return res
        .status(400)
        .json({ success: false, message: 'Only pending requests can be rejected.' });
    }

    const project = await Project.findById(joinRequest.project);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    if (!project.owner.equals(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: 'Only the project owner can reject this request.' });
    }

    joinRequest.status = 'Rejected';
    await joinRequest.save();

    const updated = await JoinRequest.findById(joinRequest._id)
      .populate('project', 'title category icon theme')
      .populate('applicant', 'name email role');

    return res.json({
      success: true,
      message: 'Join request rejected.',
      joinRequest: updated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/join-requests/:id - Cancel a pending request (applicant only)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return res.status(404).json({ success: false, message: 'Join request not found.' });
    }

    if (!joinRequest.applicant.equals(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: 'You can only cancel your own join requests.' });
    }

    if (joinRequest.status !== 'Pending') {
      return res
        .status(400)
        .json({ success: false, message: 'Only pending requests can be cancelled.' });
    }

    await JoinRequest.deleteOne({ _id: joinRequest._id });

    return res.json({
      success: true,
      message: 'Join request cancelled.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

```


## Output
- `Screenshots/Screenshot 2026-12-21 120206.png`
- `Screenshots/Screenshot 2026-12-21 120216.png`

## Result
RESTful APIs with Express.js and MongoDB were successfully implemented and tested.
