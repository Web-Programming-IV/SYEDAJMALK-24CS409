
const express = require('express');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const JoinRequest = require('../models/JoinRequest');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isValidObjectId(id) {
  return mongoose.isValidObjectId(id);
}

async function findPopulatedProject(id) {
  return Project.findById(id)
    .populate('owner', 'name email role')
    .populate('members', 'name email role');
}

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

    const populated = await findPopulatedProject(project._id);

    return res.status(201).json({ success: true, project: populated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/projects/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid project ID is required.' });
    }

    const project = await findPopulatedProject(req.params.id);

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    return res.json({ success: true, project });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/projects/:id - Update a project (owner only)
router.put('/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid project ID is required.' });
    }

    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }
    if (!project.owner.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the project owner can edit this project.' });
    }

    const editableFields = ['title', 'description', 'category', 'type', 'icon', 'theme', 'status', 'progress'];
    const suppliedFields = editableFields.filter((field) => req.body[field] !== undefined);
    if (suppliedFields.length === 0) {
      return res.status(400).json({ success: false, message: 'Provide at least one editable project field.' });
    }
    if (req.body.title !== undefined && !String(req.body.title).trim()) {
      return res.status(400).json({ success: false, message: 'Project title cannot be empty.' });
    }
    if (req.body.category !== undefined && !String(req.body.category).trim()) {
      return res.status(400).json({ success: false, message: 'Project category cannot be empty.' });
    }
    if (
      req.body.progress !== undefined &&
      (typeof req.body.progress !== 'number' || req.body.progress < 0 || req.body.progress > 100)
    ) {
      return res.status(400).json({ success: false, message: 'Project progress must be a number from 0 to 100.' });
    }

    suppliedFields.forEach((field) => {
      if (field === 'progress') {
        project[field] = req.body[field];
      } else {
        project[field] = String(req.body[field]).trim();
      }
    });
    await project.save();

    const populated = await findPopulatedProject(project._id);
    return res.json({ success: true, project: populated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/projects/:id - Delete a project and its join requests (owner only)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid project ID is required.' });
    }

    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }
    if (!project.owner.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the project owner can delete this project.' });
    }

    await JoinRequest.deleteMany({ project: project._id });
    await Project.deleteOne({ _id: project._id });

    return res.json({ success: true, message: 'Project and related join requests deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
