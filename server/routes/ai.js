const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getAiStatus,
  runCommand,
  getBriefing,
} = require('../controllers/aiController');

router.use(protect);

router.get('/status', getAiStatus);
router.post('/command', runCommand);
router.post('/briefing', getBriefing);

module.exports = router;
