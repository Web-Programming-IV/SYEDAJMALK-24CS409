const express = require('express');
const mongoose = require('mongoose');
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

function isValidObjectId(id) {
  return mongoose.isValidObjectId(id);
}

// POST /api/join-requests - Submit a join request
router.post('/', requireAuth, async (req, res) => {
  try {
    const { projectId, role, skills, message } = req.body;

    if (!projectId) {
      return res.status(400).json({ success: false, message: 'Project ID is required.' });
    }
    if (!isValidObjectId(projectId)) {
      return res.status(400).json({ success: false, message: 'Valid project ID is required.' });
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
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid join request ID is required.' });
    }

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
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid join request ID is required.' });
    }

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
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Valid join request ID is required.' });
    }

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
