// Simple file-based storage for development
const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');

// Ensure data directory exists
async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (err) {
    // Directory already exists
  }
}

// Initialize storage
async function initStorage() {
  await ensureDataDir();
  try {
    await fs.access(USERS_FILE);
  } catch {
    await fs.writeFile(USERS_FILE, '[]');
  }
  try {
    await fs.access(TASKS_FILE);
  } catch {
    await fs.writeFile(TASKS_FILE, '[]');
  }
}

// User operations
async function getUsers() {
  const data = await fs.readFile(USERS_FILE, 'utf8');
  return JSON.parse(data);
}

async function saveUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
}

async function findUser(query) {
  const users = await getUsers();
  return users.find(user => 
    (query.username && user.username === query.username) ||
    (query.email && user.email === query.email) ||
    (query._id && user._id === query._id)
  );
}

async function createUser(userData) {
  const users = await getUsers();
  const newUser = {
    _id: Date.now().toString(),
    ...userData,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  users.push(newUser);
  await saveUsers(users);
  return newUser;
}

async function updateUser(id, updates) {
  const users = await getUsers();
  const index = users.findIndex(user => user._id === id);
  if (index === -1) return null;
  users[index] = { ...users[index], ...updates, updatedAt: new Date() };
  await saveUsers(users);
  return users[index];
}

// Task operations
async function getTasks() {
  const data = await fs.readFile(TASKS_FILE, 'utf8');
  return JSON.parse(data);
}

async function saveTasks(tasks) {
  await fs.writeFile(TASKS_FILE, JSON.stringify(tasks, null, 2));
}

async function findTasks(query) {
  const tasks = await getTasks();
  return tasks.filter(task => {
    if (query.user && task.user !== query.user) return false;
    if (query.status && task.status !== query.status) return false;
    if (query.search) {
      const searchLower = query.search.toLowerCase();
      if (!task.title.toLowerCase().includes(searchLower) && 
          !task.description?.toLowerCase().includes(searchLower)) {
        return false;
      }
    }
    return true;
  });
}

async function createTask(taskData) {
  const tasks = await getTasks();
  const newTask = {
    _id: Date.now().toString(),
    ...taskData,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  tasks.push(newTask);
  await saveTasks(tasks);
  return newTask;
}

async function updateTask(id, userId, updates) {
  const tasks = await getTasks();
  const index = tasks.findIndex(task => task._id === id && task.user === userId);
  if (index === -1) return null;
  tasks[index] = { ...tasks[index], ...updates, updatedAt: new Date() };
  await saveTasks(tasks);
  return tasks[index];
}

async function deleteTask(id, userId) {
  const tasks = await getTasks();
  const index = tasks.findIndex(task => task._id === id && task.user === userId);
  if (index === -1) return null;
  const deletedTask = tasks.splice(index, 1)[0];
  await saveTasks(tasks);
  return deletedTask;
}

module.exports = {
  initStorage,
  findUser,
  createUser,
  updateUser,
  findTasks,
  createTask,
  updateTask,
  deleteTask
};
