require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const { initStorage } = require('./storage');

const app = express();
app.use(cors());
app.use(express.json());

// Global variable to track storage type
global.useMongoStorage = false;

// Initialize storage (try MongoDB first, fallback to file storage)
async function initializeStorage() {
  try {
    const mongoConnected = await connectDB();
    if (mongoConnected) {
      global.useMongoStorage = true;
      console.log('Using MongoDB storage');
    } else {
      await initStorage();
      console.log('Using file-based storage');
    }
  } catch (error) {
    console.error('Storage initialization error:', error);
    await initStorage();
    console.log('Falling back to file-based storage');
  }
}

initializeStorage();

// Routes
app.use('/api/tasks', require('./routes/tasks'));

app.get('/', (req, res) => {
  const storageType = global.useMongoStorage ? 'MongoDB' : 'File Storage';
  res.send(`To-Do List API Running with Firebase Auth and ${storageType}`);
});

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
