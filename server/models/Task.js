const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Please add a title'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['jogging', 'tiktok', 'forex', 'academic', 'diary', 'other'],
      required: true,
    },
    // For Forex specifically
    forexJournal: {
      pair: String, // e.g. EURUSD
      direction: { type: String, enum: ['buy', 'sell', null], default: null },
      entryPrice: Number,
      exitPrice: Number,
      lotSize: Number,
      profitLoss: Number,
      notes: String,
      strategy: String,
    },
    // Scheduling
    scheduledStart: Date,
    scheduledEnd: Date,
    durationMinutes: Number,
    isRecurring: { type: Boolean, default: false },
    recurrenceRule: String, // e.g. "daily", "weekdays", "weekly"
    // Status
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed', 'skipped', 'cancelled'],
      default: 'pending',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    // Google Calendar sync
    googleEventId: String,
    // Academic specific
    subject: String,
    dueDate: Date,
    // Diary
    mood: {
      type: String,
      enum: ['great', 'good', 'okay', 'bad', 'terrible', null],
      default: null,
    },
    tags: [String],
  },
  { timestamps: true }
);

taskSchema.index({ user: 1, scheduledStart: 1 });
taskSchema.index({ user: 1, category: 1 });

module.exports = mongoose.model('Task', taskSchema);
