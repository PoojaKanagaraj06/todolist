// MongoDB-based storage service with status organization
const Task = require('../models/Task');

class TaskService {
  // Create a new task
  static async createTask(taskData) {
    try {
      const task = new Task({
        title: taskData.title,
        description: taskData.description || '',
        priority: taskData.priority || 'Medium',
        status: 'Pending', // Always start as pending
        dueDate: taskData.dueDate ? new Date(taskData.dueDate) : null,
        user: taskData.user
      });
      
      await task.save();
      return task;
    } catch (error) {
      throw new Error(`Failed to create task: ${error.message}`);
    }
  }

  // Get all tasks for a user, optionally filtered by status
  static async getUserTasks(userId, status = null) {
    try {
      let query = { user: userId };
      
      if (status && ['Pending', 'Completed'].includes(status)) {
        query.status = status;
      }
      
      const tasks = await Task.find(query).sort({ createdAt: -1 });
      return tasks;
    } catch (error) {
      throw new Error(`Failed to fetch tasks: ${error.message}`);
    }
  }

  // Get tasks organized by status
  static async getTasksByStatus(userId) {
    try {
      const [pendingTasks, completedTasks] = await Promise.all([
        Task.findPendingByUser(userId),
        Task.findCompletedByUser(userId)
      ]);
      
      return {
        pending: pendingTasks,
        completed: completedTasks,
        stats: {
          totalPending: pendingTasks.length,
          totalCompleted: completedTasks.length,
          total: pendingTasks.length + completedTasks.length
        }
      };
    } catch (error) {
      throw new Error(`Failed to fetch tasks by status: ${error.message}`);
    }
  }

  // Update task (including status changes)
  static async updateTask(taskId, userId, updates) {
    try {
      const task = await Task.findOne({ _id: taskId, user: userId });
      
      if (!task) {
        throw new Error('Task not found or unauthorized');
      }

      // Update fields
      if (updates.title !== undefined) task.title = updates.title;
      if (updates.description !== undefined) task.description = updates.description;
      if (updates.priority !== undefined) task.priority = updates.priority;
      if (updates.dueDate !== undefined) {
        task.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
      }
      
      // Handle status change
      if (updates.status !== undefined && ['Pending', 'Completed'].includes(updates.status)) {
        task.status = updates.status;
      }

      await task.save();
      return task;
    } catch (error) {
      throw new Error(`Failed to update task: ${error.message}`);
    }
  }

  // Toggle task status between Pending and Completed
  static async toggleTaskStatus(taskId, userId) {
    try {
      const task = await Task.findOne({ _id: taskId, user: userId });
      
      if (!task) {
        throw new Error('Task not found or unauthorized');
      }

      task.status = task.status === 'Pending' ? 'Completed' : 'Pending';
      await task.save();
      
      return task;
    } catch (error) {
      throw new Error(`Failed to toggle task status: ${error.message}`);
    }
  }

  // Delete a task
  static async deleteTask(taskId, userId) {
    try {
      const task = await Task.findOneAndDelete({ _id: taskId, user: userId });
      
      if (!task) {
        throw new Error('Task not found or unauthorized');
      }

      return task;
    } catch (error) {
      throw new Error(`Failed to delete task: ${error.message}`);
    }
  }

  // Search tasks by title or description
  static async searchTasks(userId, searchTerm, status = null) {
    try {
      let query = {
        user: userId,
        $or: [
          { title: { $regex: searchTerm, $options: 'i' } },
          { description: { $regex: searchTerm, $options: 'i' } }
        ]
      };

      if (status && ['Pending', 'Completed'].includes(status)) {
        query.status = status;
      }

      const tasks = await Task.find(query).sort({ createdAt: -1 });
      return tasks;
    } catch (error) {
      throw new Error(`Failed to search tasks: ${error.message}`);
    }
  }

  // Get task statistics
  static async getTaskStatistics(userId) {
    try {
      const stats = await Task.getTaskStats(userId);
      
      const result = {
        totalTasks: 0,
        pendingTasks: 0,
        completedTasks: 0,
        tasksByPriority: {
          High: 0,
          Medium: 0,
          Low: 0
        }
      };

      stats.forEach(stat => {
        if (stat._id === 'Pending') {
          result.pendingTasks = stat.count;
          result.totalTasks += stat.count;
        } else if (stat._id === 'Completed') {
          result.completedTasks = stat.count;
          result.totalTasks += stat.count;
        }
      });

      // Get priority breakdown
      const priorityStats = await Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: '$priority', count: { $sum: 1 } } }
      ]);

      priorityStats.forEach(stat => {
        if (result.tasksByPriority.hasOwnProperty(stat._id)) {
          result.tasksByPriority[stat._id] = stat.count;
        }
      });

      return result;
    } catch (error) {
      throw new Error(`Failed to get task statistics: ${error.message}`);
    }
  }
}

module.exports = TaskService;
