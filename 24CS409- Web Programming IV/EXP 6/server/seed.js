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
        icon: '🌸',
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
        icon: '🚀',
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
        icon: '🌿',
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
        icon: '🎓',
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
        icon: '🌱',
      },
      {
        title: 'SkillConnect',
        category: 'Education',
        description: 'Connect students with mentors and learning opportunities.',
        authorName: 'Rahul M',
        votes: 74,
        status: 'New',
        color: 'peach',
        icon: '💡',
      },
    ]);
  }

  console.log('Seeded initial IdeaSpace users, projects, and ideas.');
}

module.exports = seedInitialData;
