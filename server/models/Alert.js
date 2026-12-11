const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: [
        'expense-threshold',
        'task-reminder',
        'forex-session',
        'jogging-reminder',
        'tiktok-time',
        'academic-due',
        'diary-prompt',
        'custom',
      ],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    relatedId: mongoose.Schema.Types.ObjectId, // task or transaction id
    relatedModel: String, // 'Task' or 'Transaction'
    scheduledFor: Date,
    triggeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

alertSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Alert', alertSchema);
