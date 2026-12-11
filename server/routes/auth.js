const express = require('express');
const router = express.Router();
const {
  register,
  verifyOtp,
  resendOtp,
  login,
  getMe,
  getGoogleAuthUrl,
  googleCallback,
  saveGoogleTokens,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', login);
router.get('/me', protect, getMe);
router.get('/google', protect, getGoogleAuthUrl);
router.get('/google/callback', googleCallback);
router.post('/google/tokens', protect, saveGoogleTokens);

module.exports = router;
