const mongoose = require('mongoose');

const kycSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    id_type: {
      type: String,
      required: true,
    },
    value: {
      type: String,
      required: true,
    },
    upload_proof: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

const KYC = mongoose.model('KYC', kycSchema);
module.exports = KYC;
