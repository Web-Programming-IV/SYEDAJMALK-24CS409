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
    default: '✨',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Idea', ideaSchema);
