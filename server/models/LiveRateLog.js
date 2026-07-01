const mongoose = require('mongoose');

const liveRateLogSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gold_per_gram: {
      type: Number,
      required: true,
    },
    silver_per_gram: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const LiveRateLog = mongoose.model('LiveRateLog', liveRateLogSchema);
module.exports = LiveRateLog;
