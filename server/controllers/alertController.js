const Alert = require('../models/Alert');

// @desc    Get all alerts
// @route   GET /api/alerts
exports.getAlerts = async (req, res) => {
  try {
    const { unread } = req.query;
    const filter = { user: req.user._id };
    if (unread === 'true') filter.isRead = false;

    const alerts = await Alert.find(filter).sort({ createdAt: -1 }).limit(50);
    const unreadCount = await Alert.countDocuments({ user: req.user._id, isRead: false });

    res.json({ success: true, unreadCount, data: alerts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark alert as read
// @route   PUT /api/alerts/:id/read
exports.markAsRead = async (req, res) => {
  try {
    const alert = await Alert.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }
    res.json({ success: true, data: alert });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark all as read
// @route   PUT /api/alerts/read-all
exports.markAllAsRead = async (req, res) => {
  try {
    await Alert.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
    res.json({ success: true, message: 'All alerts marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete alert
// @route   DELETE /api/alerts/:id
exports.deleteAlert = async (req, res) => {
  try {
    const alert = await Alert.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }
    res.json({ success: true, message: 'Alert deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
