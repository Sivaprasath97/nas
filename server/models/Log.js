const mongoose = require('mongoose');

const logSchema = new mongoose.Schema(
  {
    enrollment_scheme_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EnrollmentScheme',
      required: true,
    },
    month: {
      type: Number,
      required: true,
    },
    amount: {
      type: Number,
    },
    payment_method: {
      type: String,
      enum: ['Cash', 'Online Payment'],
    },
    gram_value: {
      type: Number,
      default: 0,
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
    status: {
      type: String,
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
  },
  {
    timestamps: true,
  }
);

const Log = mongoose.model('Log', logSchema);
module.exports = Log;
