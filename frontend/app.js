// To-Do List Management Application
const API = 'http://localhost:5002/api';

let currentUser = null;
let token = '';
let allTasks = [];

// Wait for Firebase to be loaded
function waitForFirebase() {
  return new Promise((resolve) => {
    const checkFirebase = () => {
      if (window.firebaseAuth && window.onAuthStateChanged) {
        resolve();
      } else {
        setTimeout(checkFirebase, 100);
      }
    };
    checkFirebase();
  });
}

// Initialize the app
async function initApp() {
  await waitForFirebase();
  
  // Listen for authentication state changes
  window.onAuthStateChanged(window.firebaseAuth, (user) => {
    currentUser = user;
    if (user) {
      // User is signed in
      user.getIdToken().then((idToken) => {
        token = idToken;
        showDashboard();
        loadTasks();
      });
    } else {
      // User is signed out
      currentUser = null;
      token = '';
      showAuth();
    }
  });

  // Set up form event listeners
  setupEventListeners();
}

// Setup event listeners
function setupEventListeners() {
  // Login form
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await handleLogin();
  });

  // Register form
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await handleRegister();
  });

  // Forgot password form
  document.getElementById('forgotForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await handleForgotPassword();
  });

  // Task creation form
  document.getElementById('taskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await createTask();
  });
}

// Module 1: Authentication Functions
function showAuth() {
  document.getElementById('auth-section').style.display = 'block';
  document.getElementById('dashboard-section').style.display = 'none';
  showLogin();
}

function showDashboard() {
  document.getElementById('auth-section').style.display = 'none';
  document.getElementById('dashboard-section').style.display = 'block';
  
  // Display user information
  const userEmailElement = document.getElementById('user-email');
  if (currentUser) {
    const displayName = currentUser.displayName || currentUser.email;
    const email = currentUser.email;
    
    if (currentUser.displayName) {
      userEmailElement.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
          ${currentUser.photoURL ? `<img src="${currentUser.photoURL}" style="width: 32px; height: 32px; border-radius: 50%;" alt="Profile">` : ''}
          <div>
            <div style="font-weight: 600;">${displayName}</div>
            <div style="font-size: 12px; color: #666;">${email}</div>
          </div>
        </div>
      `;
    } else {
      userEmailElement.textContent = email;
    }
  }
}

function showLogin() {
  document.getElementById('login-form').style.display = 'block';
  document.getElementById('register-form').style.display = 'none';
  document.getElementById('forgot-form').style.display = 'none';
  clearMessages();
}

function showRegister() {
  document.getElementById('login-form').style.display = 'none';
  document.getElementById('register-form').style.display = 'block';
  document.getElementById('forgot-form').style.display = 'none';
  clearMessages();
}

function showForgotPassword() {
  document.getElementById('login-form').style.display = 'none';
  document.getElementById('register-form').style.display = 'none';
  document.getElementById('forgot-form').style.display = 'block';
  clearMessages();
}

async function handleLogin() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  
  try {
    await window.signInWithEmailAndPassword(window.firebaseAuth, email, password);
    // onAuthStateChanged will handle the redirect
  } catch (error) {
    showError('login-error', error.message);
  }
}

async function handleRegister() {
  const username = document.getElementById('reg-username').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;
  const confirmPassword = document.getElementById('reg-confirm-password').value;
  
  if (password !== confirmPassword) {
    showError('register-error', 'Passwords do not match');
    return;
  }
  
  try {
    await window.createUserWithEmailAndPassword(window.firebaseAuth, email, password);
    // onAuthStateChanged will handle the redirect
  } catch (error) {
    showError('register-error', error.message);
  }
}

async function handleForgotPassword() {
  const email = document.getElementById('forgot-email').value;
  
  try {
    await window.sendPasswordResetEmail(window.firebaseAuth, email);
    showSuccess('forgot-success', 'Password reset email sent! Check your inbox.');
    document.getElementById('forgot-error').style.display = 'none';
  } catch (error) {
    showError('forgot-error', error.message);
    document.getElementById('forgot-success').style.display = 'none';
  }
}

async function signInWithGoogle() {
  // Show loading state
  const googleButtons = document.querySelectorAll('.google-signin-btn');
  googleButtons.forEach(btn => {
    btn.disabled = true;
    btn.innerHTML = `
      <div style="width: 18px; height: 18px; border: 2px solid #f3f3f3; border-top: 2px solid #4285f4; border-radius: 50%; animation: spin 1s linear infinite;"></div>
      Signing in...
    `;
  });
  
  try {
    const result = await window.signInWithPopup(window.firebaseAuth, window.googleProvider);
    // The signed-in user info
    const user = result.user;
    console.log('Google sign-in successful:', user.email);
    // onAuthStateChanged will handle the redirect
  } catch (error) {
    console.error('Google sign-in error:', error);
    
    // Restore button state
    googleButtons.forEach(btn => {
      btn.disabled = false;
      btn.innerHTML = `
        <img src="https://developers.google.com/identity/images/g-logo.png" alt="Google logo">
        ${btn.textContent.includes('Sign up') ? 'Sign up with Google' : 'Continue with Google'}
      `;
    });
    
    // Show error in the appropriate form
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm.style.display !== 'none') {
      showError('login-error', 'Google sign-in failed: ' + error.message);
    } else if (registerForm.style.display !== 'none') {
      showError('register-error', 'Google sign-in failed: ' + error.message);
    }
  }
}

async function logout() {
  try {
    await window.signOut(window.firebaseAuth);
    // onAuthStateChanged will handle the redirect
  } catch (error) {
    console.error('Logout error:', error);
  }
}

// Module 2: Task Management Functions
async function createTask() {
  if (!currentUser || !token) return;
  
  const title = document.getElementById('task-title').value;
  const description = document.getElementById('task-description').value;
  const dueDate = document.getElementById('task-due-date').value;
  const priority = document.getElementById('task-priority').value;
  
  try {
    const response = await fetch(`${API}/tasks`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json', 
        Authorization: `Bearer ${token}`,
        'Firebase-User-ID': currentUser.uid
      },
      body: JSON.stringify({ title, description, dueDate, priority })
    });
    
    if (response.ok) {
      document.getElementById('taskForm').reset();
      await loadTasks();
    }
  } catch (error) {
    console.error('Error creating task:', error);
  }
}

async function loadTasks() {
  if (!currentUser || !token) return;
  
  try {
    // Load tasks organized by status for better display
    const response = await fetch(`${API}/tasks?organized=true`, { 
      headers: { 
        Authorization: `Bearer ${token}`,
        'Firebase-User-ID': currentUser.uid
      } 
    });
    
    if (response.ok) {
      const organizedData = await response.json();
      
      // For compatibility with existing display logic, flatten the organized structure
      allTasks = [...organizedData.pending, ...organizedData.completed];
      
      // Update task counts
      document.getElementById('pending-count').textContent = organizedData.stats.totalPending;
      document.getElementById('completed-count').textContent = organizedData.stats.totalCompleted;
      
      filterTasks();
    } else {
      console.error('Failed to load tasks:', response.status, response.statusText);
    }
  } catch (error) {
    console.error('Error loading tasks:', error);
  }
}

async function toggleTaskStatus(taskId, currentStatus) {
  if (!currentUser || !token) return;
  
  try {
    // Use the new toggle endpoint for simpler status switching
    const response = await fetch(`${API}/tasks/${taskId}/toggle`, {
      method: 'PATCH',
      headers: { 
        'Content-Type': 'application/json', 
        Authorization: `Bearer ${token}`,
        'Firebase-User-ID': currentUser.uid
      }
    });
    
    if (response.ok) {
      await loadTasks();
    } else {
      console.error('Failed to toggle task status:', response.status, response.statusText);
    }
  } catch (error) {
    console.error('Error updating task:', error);
  }
}

async function editTask(taskId) {
  const task = allTasks.find(t => t._id === taskId);
  if (!task) return;
  
  const title = prompt('Edit Title:', task.title);
  if (title === null) return;
  
  const description = prompt('Edit Description:', task.description || '');
  if (description === null) return;
  
  const dueDate = prompt('Edit Due Date (YYYY-MM-DD):', task.dueDate || '');
  const priority = prompt('Edit Priority (Low, Medium, High):', task.priority);
  
  try {
    const response = await fetch(`${API}/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 
        'Content-Type': 'application/json', 
        Authorization: `Bearer ${token}`,
        'Firebase-User-ID': currentUser.uid
      },
      body: JSON.stringify({ title, description, dueDate, priority })
    });
    
    if (response.ok) {
      await loadTasks();
    }
  } catch (error) {
    console.error('Error editing task:', error);
  }
}

async function deleteTask(taskId) {
  if (!confirm('Are you sure you want to delete this task?')) return;
  
  try {
    const response = await fetch(`${API}/tasks/${taskId}`, {
      method: 'DELETE',
      headers: { 
        Authorization: `Bearer ${token}`,
        'Firebase-User-ID': currentUser.uid
      }
    });
    
    if (response.ok) {
      await loadTasks();
    }
  } catch (error) {
    console.error('Error deleting task:', error);
  }
}

// Module 3: Dashboard Functions
function filterTasks() {
  const searchTerm = document.getElementById('search-input').value.toLowerCase();
  const statusFilter = document.getElementById('status-filter').value;
  
  let filteredTasks = allTasks;
  
  // Apply search filter
  if (searchTerm) {
    filteredTasks = filteredTasks.filter(task => 
      task.title.toLowerCase().includes(searchTerm) || 
      (task.description && task.description.toLowerCase().includes(searchTerm))
    );
  }
  
  // Apply status filter
  if (statusFilter !== 'all') {
    const status = statusFilter === 'pending' ? 'Pending' : 'Completed';
    filteredTasks = filteredTasks.filter(task => task.status === status);
  }
  
  // Sort tasks
  sortFilteredTasks(filteredTasks);
}

function sortTasks() {
  filterTasks(); // This will also apply sorting
}

function sortFilteredTasks(tasks) {
  const sortBy = document.getElementById('sort-by').value;
  
  tasks.sort((a, b) => {
    switch (sortBy) {
      case 'created-desc':
        return new Date(b.createdAt) - new Date(a.createdAt);
      case 'created-asc':
        return new Date(a.createdAt) - new Date(b.createdAt);
      case 'due-desc':
        return new Date(b.dueDate || 0) - new Date(a.dueDate || 0);
      case 'due-asc':
        return new Date(a.dueDate || 0) - new Date(b.dueDate || 0);
      case 'priority':
        const priorityOrder = { 'High': 3, 'Medium': 2, 'Low': 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      default:
        return 0;
    }
  });
  
  displayTasks(tasks);
}

function displayTasks(tasks) {
  const pendingTasks = tasks.filter(task => task.status === 'Pending');
  const completedTasks = tasks.filter(task => task.status === 'Completed');
  
  document.getElementById('pending-count').textContent = pendingTasks.length;
  document.getElementById('completed-count').textContent = completedTasks.length;
  
  renderTasksInContainer('pending-tasks', pendingTasks);
  renderTasksInContainer('completed-tasks', completedTasks);
}

function renderTasksInContainer(containerId, tasks) {
  const container = document.getElementById(containerId);
  
  if (tasks.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">No tasks found</p>';
    return;
  }
  
  container.innerHTML = tasks.map(task => {
    const dueDate = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date';
    const createdDate = new Date(task.createdAt).toLocaleDateString();
    const completedDate = task.completedAt ? new Date(task.completedAt).toLocaleDateString() : null;
    
    return `
      <div class="task-item ${task.status.toLowerCase()}">
        <div class="task-header">
          <h4 class="task-title">${task.title}</h4>
          <span class="task-priority ${task.priority.toLowerCase()}">${task.priority}</span>
        </div>
        <div class="task-description">${task.description || 'No description'}</div>
        <div class="task-meta">
          <span>Created: ${createdDate}</span>
          <span>Due: ${dueDate}</span>
          ${task.status === 'Completed' && completedDate ? `<span>Completed: ${completedDate}</span>` : ''}
        </div>
        <div class="task-actions">
          <button class="btn-${task.status === 'Pending' ? 'complete' : 'pending'}" 
                  onclick="toggleTaskStatus('${task._id}', '${task.status}')">
            ${task.status === 'Pending' ? 'Mark Complete' : 'Mark Pending'}
          </button>
          <button class="btn-edit" onclick="editTask('${task._id}')">Edit</button>
          <button class="btn-delete" onclick="deleteTask('${task._id}')">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

// Utility Functions
function showError(elementId, message) {
  const element = document.getElementById(elementId);
  element.textContent = message;
  element.style.display = 'block';
}

function showSuccess(elementId, message) {
  const element = document.getElementById(elementId);
  element.textContent = message;
  element.style.display = 'block';
}

function clearMessages() {
  const errorElements = document.querySelectorAll('.error-message');
  const successElements = document.querySelectorAll('.success-message');
  
  errorElements.forEach(el => {
    el.style.display = 'none';
    el.textContent = '';
  });
  
  successElements.forEach(el => {
    el.style.display = 'none';
    el.textContent = '';
  });
}

// Make functions available globally
window.showLogin = showLogin;
window.showRegister = showRegister;
window.showForgotPassword = showForgotPassword;
window.signInWithGoogle = signInWithGoogle;
window.logout = logout;
window.filterTasks = filterTasks;
window.sortTasks = sortTasks;
window.toggleTaskStatus = toggleTaskStatus;
window.editTask = editTask;
window.deleteTask = deleteTask;

// Initialize the app when page loads
document.addEventListener('DOMContentLoaded', initApp);
