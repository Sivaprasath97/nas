const mongoose = require('mongoose');

const redemptionRequestSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    enrollment_scheme_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EnrollmentScheme',
      required: true,
    },
    initial_amount: {
      type: Number,
      required: true,
    },
    total_amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'processed', 'rejected'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

const RedemptionRequest = mongoose.model('RedemptionRequest', redemptionRequestSchema);
module.exports = RedemptionRequest;
