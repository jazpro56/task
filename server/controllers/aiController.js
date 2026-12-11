const {
  runMultimodalCommand,
  generateDailyBriefing,
  INTERACTION_MODEL,
  TTS_MODEL,
} = require('../services/geminiService');

// @desc    Check if Gemini API is configured
// @route   GET /api/ai/status
exports.getAiStatus = async (req, res) => {
  res.json({
    success: true,
    configured: Boolean(process.env.GEMINI_API_KEY),
    model: INTERACTION_MODEL,
    ttsModel: TTS_MODEL,
  });
};

// @desc    Execute a multimodal natural-language command via Gemini Interactions API
// @route   POST /api/ai/command
exports.runCommand = async (req, res) => {
  try {
    const { prompt, previousInteractionId, attachment } = req.body || {};

    if (!prompt?.trim() && !attachment?.data) {
      return res.status(400).json({
        success: false,
        message: 'Provide a text prompt or an attachment.',
      });
    }

    const result = await runMultimodalCommand({
      user: req.user,
      prompt,
      previousInteractionId,
      attachment,
    });

    res.json({ success: true, data: result });
  } catch (error) {
    const status = error.statusCode || error.status || 500;
    console.error('AI command error:', error.message);
    res.status(status).json({
      success: false,
      message: error.message || 'Gemini command failed',
    });
  }
};

// @desc    Generate cross-domain daily briefing (with optional TTS audio)
// @route   POST /api/ai/briefing
exports.getBriefing = async (req, res) => {
  try {
    const { speak = false } = req.body || {};
    const result = await generateDailyBriefing({ user: req.user, speak });
    res.json({ success: true, data: result });
  } catch (error) {
    const status = error.statusCode || error.status || 500;
    console.error('AI briefing error:', error.message);
    res.status(status).json({
      success: false,
      message: error.message || 'Failed to generate daily briefing',
    });
  }
};
