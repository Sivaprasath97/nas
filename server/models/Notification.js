const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['Payment', 'KYC', 'Excuse', 'Redemption'],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    data_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    is_read: {
      type: Boolean,
      default: false,
    },
    is_for_admin: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Notification = mongoose.model('Notification', notificationSchema);
module.exports = Notification;
