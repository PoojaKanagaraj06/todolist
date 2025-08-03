const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['Pending', 'Completed'],
    default: 'Pending',
    required: true
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    default: 'Medium',
    required: true
  },
  dueDate: {
    type: Date,
    default: null
  },
  user: {
    type: String, // Firebase UID
    required: true,
    index: true
  },
  completedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true // This creates createdAt and updatedAt fields automatically
});

// Index for efficient queries by user and status
taskSchema.index({ user: 1, status: 1 });
taskSchema.index({ user: 1, createdAt: -1 });
taskSchema.index({ user: 1, dueDate: 1 });

// Middleware to set completedAt when status changes to Completed
taskSchema.pre('save', function(next) {
  if (this.isModified('status')) {
    if (this.status === 'Completed' && !this.completedAt) {
      this.completedAt = new Date();
    } else if (this.status === 'Pending') {
      this.completedAt = null;
    }
  }
  next();
});

// Static methods for status-based queries
taskSchema.statics.findPendingByUser = function(userId) {
  return this.find({ user: userId, status: 'Pending' }).sort({ createdAt: -1 });
};

taskSchema.statics.findCompletedByUser = function(userId) {
  return this.find({ user: userId, status: 'Completed' }).sort({ completedAt: -1 });
};

taskSchema.statics.findByUserAndStatus = function(userId, status) {
  return this.find({ user: userId, status: status }).sort({ createdAt: -1 });
};

taskSchema.statics.getTaskStats = function(userId) {
  return this.aggregate([
    { $match: { user: userId } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        tasks: { $push: '$$ROOT' }
      }
    }
  ]);
};

module.exports = mongoose.model('Task', taskSchema);
