const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getAuthUrl, getTokensFromCode } = require('../utils/googleCalendar');

const OTP_TTL_MS = 10 * 60 * 1000;

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

const hashOtp = (otp) => {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
};

const issueOtpForUser = async (user) => {
  const otp = crypto.randomInt(100000, 1000000).toString();
  user.otpCodeHash = hashOtp(otp);
  user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  await user.save();

  console.log(`[OTP] Verification code for ${user.email}: ${otp} (valid 10 mins)`);
  return otp;
};

const buildOtpPayload = (user, otp, message) => ({
  success: true,
  requiresVerification: true,
  email: user.email,
  message,
  ...(process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
});

// @desc    Register user (requires OTP verification)
// @route   POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = String(email || '').toLowerCase().trim();

    if (!name?.trim() || !normalizedEmail || !password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Provide name, valid email, and a password of at least 6 characters.',
      });
    }

    let user = await User.findOne({ email: normalizedEmail });
    if (user && user.isVerified) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    if (user && !user.isVerified) {
      user.name = name.trim();
      user.password = password;
    } else {
      user = new User({
        name: name.trim(),
        email: normalizedEmail,
        password,
        isVerified: false,
      });
    }

    const otp = await issueOtpForUser(user);

    res.status(user.isNew ? 201 : 200).json(
      buildOtpPayload(
        user,
        otp,
        'Verification OTP sent. Enter the 6-digit code to activate your account.'
      )
    );
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Verify registration OTP and issue JWT
// @route   POST /api/auth/verify-otp
exports.verifyOtp = async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || '').toLowerCase().trim();
    const cleanOtp = String(req.body?.otp || '').trim();

    if (!normalizedEmail || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: 'Provide your email and a valid 6-digit OTP code.',
      });
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+otpCodeHash +otpExpiresAt'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Account is already verified. Please sign in.',
      });
    }

    if (!user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'OTP has expired. Request a new code.',
      });
    }

    const candidateHash = Buffer.from(hashOtp(cleanOtp), 'hex');
    const storedHash = Buffer.from(user.otpCodeHash, 'hex');
    if (
      candidateHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(candidateHash, storedHash)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP code. Please try again.',
      });
    }

    user.isVerified = true;
    user.otpCodeHash = undefined;
    user.otpExpiresAt = undefined;
    await user.save();

    res.json({
      success: true,
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        preferences: user.preferences,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Resend registration OTP
// @route   POST /api/auth/resend-otp
exports.resendOtp = async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || '').toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Account is already verified. Please sign in.',
      });
    }

    const otp = await issueOtpForUser(user);
    res.json(buildOtpPayload(user, otp, 'A new 6-digit OTP has been sent.'));
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.isVerified) {
      const otp = await issueOtpForUser(user);
      return res.status(403).json({
        ...buildOtpPayload(
          user,
          otp,
          'Please verify your email with the 6-digit OTP code before signing in.'
        ),
        success: false,
      });
    }

    res.json({
      success: true,
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        preferences: user.preferences,
        hasGoogle: !!user.googleTokens?.refresh_token,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
exports.getMe = async (req, res) => {
  res.json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      preferences: req.user.preferences,
      hasGoogle: !!req.user.googleTokens?.refresh_token,
    },
  });
};

// @desc    Get Google OAuth URL
// @route   GET /api/auth/google
exports.getGoogleAuthUrl = (req, res) => {
  const url = getAuthUrl();
  res.json({ success: true, url });
};

// @desc    Google OAuth callback
// @route   GET /api/auth/google/callback
exports.googleCallback = async (req, res) => {
  try {
    const { code } = req.query;
    if (!code) {
      return res.redirect(`${process.env.CLIENT_URL}/settings?error=no_code`);
    }

    const tokens = await getTokensFromCode(code);

    // We need the user to be logged in. In a real flow you might pass state.
    // For simplicity, frontend will send the tokens after redirect, or we store temporarily.
    // Better approach: frontend opens popup, or we use state param with user id.
    // Here we just return tokens to frontend via redirect query (not ideal for production).
    // Production: use state = jwt of user id.

    res.redirect(
      `${process.env.CLIENT_URL}/settings?google=success&access_token=${tokens.access_token}&refresh_token=${tokens.refresh_token || ''}&expiry=${tokens.expiry_date || ''}`
    );
  } catch (error) {
    console.error(error);
    res.redirect(`${process.env.CLIENT_URL}/settings?error=google_auth_failed`);
  }
};

// @desc    Save Google tokens (called from frontend after callback)
// @route   POST /api/auth/google/tokens
exports.saveGoogleTokens = async (req, res) => {
  try {
    const { access_token, refresh_token, expiry_date, scope, token_type } = req.body;

    req.user.googleTokens = {
      access_token,
      refresh_token: refresh_token || req.user.googleTokens?.refresh_token,
      expiry_date,
      scope,
      token_type,
    };

    await req.user.save();

    res.json({ success: true, message: 'Google Calendar connected successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
