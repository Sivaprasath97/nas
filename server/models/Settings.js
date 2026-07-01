const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    app_name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      default: '',
    },
    due_date: {
      type: Number,
      default: 5,
    },
    excuse_limit: {
      type: Number,
      default: 3,
    },
    scheme_min_amounts: [
      {
        scheme_id: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Scheme'
        },
        min_amount: {
          type: Number,
          default: 0
        }
      }
    ],
    working_time_from: {
      type: String,
      default: '09:00',
    },
    working_time_to: {
      type: String,
      default: '18:00',
    },
    day: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

const Settings = mongoose.model('Settings', settingsSchema);
module.exports = Settings;
