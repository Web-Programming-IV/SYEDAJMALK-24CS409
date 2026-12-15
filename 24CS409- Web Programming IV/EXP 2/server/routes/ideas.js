const express = require('express');
const mongoose = require('mongoose');
const Idea = require('../models/Idea');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const CATEGORY_META = {
  Technology: { color: 'lavender', icon: '🎓' },
  Environment: { color: 'mint', icon: '🌱' },
  Education: { color: 'peach', icon: '💡' },
  Design: { color: 'rose', icon: '🎨' },
  Community: { color: 'pink', icon: '🤝' },
};

function isValidObjectId(id) {
  return mongoose.isValidObjectId(id);
}

function formatIdea(idea, userId) {
  return {
    _id: idea._id,
    title: idea.title,
    category: idea.category,
    description: idea.description,
    authorName: idea.authorName,
    votes: idea.votes,
    hasVoted: idea.votedBy.some((uid) => uid.equals(userId)),
    status: idea.status,
    color: idea.color,
    icon: idea.icon,
    createdAt: idea.createdAt,
  };
}

// GET /api/ideas
router.get('/', requireAuth, async (req, res) => {
  try {
    const ideas = await Idea.find().sort({ createdAt: -1 });
    const formatted = ideas.map((idea) => formatIdea(idea, req.user._id));

    return res.json({ success: true, ideas: formatted });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/ideas/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid idea ID is required.' });
    }

    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ success: false, message: 'Idea not found.' });
    }

    return res.json({ success: true, idea: formatIdea(idea, req.user._id) });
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
    const meta = CATEGORY_META[cleanCategory] || { color: 'rose', icon: '✨' };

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
      idea: formatIdea(idea, req.user._id),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/ideas/:id/vote
router.put('/:id/vote', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid idea ID is required.' });
    }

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
      idea: formatIdea(idea, req.user._id),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/ideas/:id - Update an idea (author only)
router.put('/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid idea ID is required.' });
    }

    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ success: false, message: 'Idea not found.' });
    }
    if (!idea.author || !idea.author.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the idea author can edit this idea.' });
    }

    const { title, category, description } = req.body;
    const hasUpdate = title !== undefined || category !== undefined || description !== undefined;
    if (!hasUpdate) {
      return res.status(400).json({ success: false, message: 'Provide at least one editable idea field.' });
    }
    if (title !== undefined && (!String(title).trim())) {
      return res.status(400).json({ success: false, message: 'Idea title cannot be empty.' });
    }
    if (category !== undefined && !String(category).trim()) {
      return res.status(400).json({ success: false, message: 'Idea category cannot be empty.' });
    }

    if (title !== undefined) idea.title = String(title).trim();
    if (description !== undefined) idea.description = String(description).trim();
    if (category !== undefined) {
      idea.category = String(category).trim();
      const meta = CATEGORY_META[idea.category] || { color: 'rose', icon: '✨' };
      idea.color = meta.color;
      idea.icon = meta.icon;
    }
    await idea.save();

    return res.json({ success: true, idea: formatIdea(idea, req.user._id) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/ideas/:id - Delete an idea (author only)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid idea ID is required.' });
    }

    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ success: false, message: 'Idea not found.' });
    }
    if (!idea.author || !idea.author.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the idea author can delete this idea.' });
    }

    await Idea.deleteOne({ _id: idea._id });
    return res.json({ success: true, message: 'Idea deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
