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
    default: '✨',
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
