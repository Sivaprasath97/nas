const mongoose = require('mongoose');

const liveRateSchema = new mongoose.Schema(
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

const LiveRate = mongoose.model('LiveRate', liveRateSchema);
module.exports = LiveRate;
