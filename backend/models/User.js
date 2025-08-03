const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  securityQuestion: { type: String },
  securityAnswer: { type: String },
  resetOTP: { type: String },
  resetOTPExpires: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
