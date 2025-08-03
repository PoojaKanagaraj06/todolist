// Simplified Firebase token verification for development
// In production, you should use Firebase Admin SDK with proper service account credentials

// For development purposes, we'll create a simple middleware that accepts any token
// and extracts user info from the Firebase-User-ID header
function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  const firebaseUserID = req.headers['firebase-user-id'];
  
  if (!token || !firebaseUserID) {
    return res.status(401).json({ error: 'No token or user ID provided' });
  }
  
  // In development, we'll trust the frontend and use the user ID directly
  // In production, you should verify the Firebase ID token using Firebase Admin SDK
  req.user = {
    userId: firebaseUserID,
    email: 'user@example.com' // In production, extract from verified token
  };
  
  next();
}

module.exports = { verifyFirebaseToken };
