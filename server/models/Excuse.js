const mongoose = require('mongoose');

const excuseSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    enrollment_scheme_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EnrollmentScheme', // Ensure this matches your Enrollment model name
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    month: {
      type: Number,
      required: true,
    },
    year: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const Excuse = mongoose.model('Excuse', excuseSchema);
module.exports = Excuse;
