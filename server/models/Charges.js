const mongoose = require('mongoose');

const chargesSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gold_making_charge: {
      type: Number,
      required: true,
    },
    gold_wastage_percent: {
      type: Number,
      required: true,
    },
    gold_gst_percent: {
      type: Number,
      required: true,
    },
    gold_additional_charges: {
      type: Number,
      default: 0,
    },
    gold_rate_lock: {
      type: Boolean,
      default: false,
    },
    silver_making_charge: {
      type: Number,
      required: true,
    },
    silver_wastage_percent: {
      type: Number,
      required: true,
    },
    silver_gst_percent: {
      type: Number,
      required: true,
    },
    silver_additional_charges: {
      type: Number,
      default: 0,
    },
    silver_rate_lock: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Charges = mongoose.model('Charges', chargesSchema);
module.exports = Charges;
