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
