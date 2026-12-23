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
      icon: icon || '✨',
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
