const express = require('express');
const { verifyFirebaseToken } = require('../firebaseAuth');

const router = express.Router();

// Dynamic imports based on storage type
async function getStorageService() {
  if (global.useMongoStorage) {
    const TaskService = require('../services/TaskService');
    return TaskService;
  } else {
    // Use file storage
    const fileStorage = require('../storage');
    return {
      createTask: async (taskData) => {
        return await fileStorage.createTask({
          user: taskData.user,
          title: taskData.title,
          description: taskData.description || '',
          dueDate: taskData.dueDate,
          priority: taskData.priority || 'Medium',
          status: 'Pending'
        });
      },
      getUserTasks: async (userId, status = null) => {
        let query = { user: userId };
        if (status) query.status = status;
        return await fileStorage.findTasks(query);
      },
      getTasksByStatus: async (userId) => {
        const allTasks = await fileStorage.findTasks({ user: userId });
        const pending = allTasks.filter(task => task.status === 'Pending');
        const completed = allTasks.filter(task => task.status === 'Completed');
        return {
          pending,
          completed,
          stats: {
            totalPending: pending.length,
            totalCompleted: completed.length,
            total: allTasks.length
          }
        };
      },
      updateTask: async (taskId, userId, updates) => {
        return await fileStorage.updateTask(taskId, userId, updates);
      },
      toggleTaskStatus: async (taskId, userId) => {
        const tasks = await fileStorage.findTasks({ user: userId });
        const task = tasks.find(t => t._id === taskId);
        if (!task) throw new Error('Task not found');
        
        const newStatus = task.status === 'Pending' ? 'Completed' : 'Pending';
        return await fileStorage.updateTask(taskId, userId, { status: newStatus });
      },
      deleteTask: async (taskId, userId) => {
        return await fileStorage.deleteTask(taskId, userId);
      },
      searchTasks: async (userId, searchTerm, status = null) => {
        let query = { user: userId, search: searchTerm };
        if (status) query.status = status;
        return await fileStorage.findTasks(query);
      }
    };
  }
}

// Create Task
router.post('/', verifyFirebaseToken, async (req, res) => {
  try {
    const { title, description, dueDate, priority } = req.body;
    
    if (!title || title.trim() === '') {
      return res.status(400).json({ error: 'Title is required' });
    }

    const storage = await getStorageService();
    const task = await storage.createTask({
      user: req.user.userId,
      title: title.trim(),
      description: description ? description.trim() : '',
      dueDate,
      priority: priority || 'Medium'
    });
    
    res.status(201).json(task);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get All Tasks (with filter, sort, search)
router.get('/', verifyFirebaseToken, async (req, res) => {
  try {
    const { status, sortBy, order, search, organized } = req.query;
    const storage = await getStorageService();
    
    // If organized=true, return tasks organized by status
    if (organized === 'true') {
      const organizedTasks = await storage.getTasksByStatus(req.user.userId);
      return res.json(organizedTasks);
    }
    
    let tasks;
    
    // If search term is provided, use search functionality
    if (search && search.trim() !== '') {
      tasks = await storage.searchTasks(req.user.userId, search.trim(), status);
    } else {
      // Get all tasks, optionally filtered by status
      tasks = await storage.getUserTasks(req.user.userId, status);
    }
    
    // Apply sorting if requested
    if (sortBy) {
      tasks.sort((a, b) => {
        let aVal = a[sortBy];
        let bVal = b[sortBy];
        
        // Handle date sorting
        if (sortBy === 'dueDate' || sortBy === 'createdAt' || sortBy === 'completedAt') {
          aVal = aVal ? new Date(aVal) : new Date(0);
          bVal = bVal ? new Date(bVal) : new Date(0);
        }
        
        // Handle priority sorting
        if (sortBy === 'priority') {
          const priorityOrder = { 'High': 3, 'Medium': 2, 'Low': 1 };
          aVal = priorityOrder[aVal] || 0;
          bVal = priorityOrder[bVal] || 0;
        }
        
        if (order === 'desc') {
          return bVal > aVal ? 1 : -1;
        } else {
          return aVal > bVal ? 1 : -1;
        }
      });
    }
    
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update Task
router.put('/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const { title, description, dueDate, priority, status } = req.body;
    
    const updates = {};
    if (title !== undefined) updates.title = title.trim();
    if (description !== undefined) updates.description = description ? description.trim() : '';
    if (dueDate !== undefined) updates.dueDate = dueDate;
    if (priority !== undefined) updates.priority = priority;
    if (status !== undefined) updates.status = status;
    
    const storage = await getStorageService();
    const task = await storage.updateTask(req.params.id, req.user.userId, updates);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    res.json(task);
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    res.status(400).json({ error: err.message });
  }
});

// Toggle Task Status
router.patch('/:id/toggle', verifyFirebaseToken, async (req, res) => {
  try {
    const storage = await getStorageService();
    const task = await storage.toggleTaskStatus(req.params.id, req.user.userId);
    res.json(task);
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    res.status(400).json({ error: err.message });
  }
});

// Delete Task
router.delete('/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const storage = await getStorageService();
    await storage.deleteTask(req.params.id, req.user.userId);
    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
