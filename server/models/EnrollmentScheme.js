const mongoose = require('mongoose');

const enrollmentSchemeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    scheme_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
    },
    payment_method: {
      type: String,
      enum: ['Cash', 'Online Payment'],
      required: true,
    },
    transaction_id: {
      type: String,
      default: null,
    },
    image: {
      type: String,
      default: null,
    },
    payment_request_id: {
      type: String,
      default: null,
    },
    initial_deposit_amount: {
      type: Number,
      required: true,
    },
    gram_value: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'completed'],
      default: 'pending',
    },
    live_rate: {
      type: Number,
      default: 0,
    },
    invoice_id: {
      type: String,
      default: null,
    },
    actual_date: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const EnrollmentScheme = mongoose.model('EnrollmentScheme', enrollmentSchemeSchema);
module.exports = EnrollmentScheme;
