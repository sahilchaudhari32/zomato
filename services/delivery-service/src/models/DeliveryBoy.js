
const mongoose = require("mongoose");

const deliveryBoySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  phone: {
    type: String,
    required: true,
    trim: true
  },
  availability: {
    type: String,
    enum: ["offline", "online", "busy"],
    default: "offline"
  },
  activeTask: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "DeliveryTask",
    default: null
  },
  tokenVersion: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model("DeliveryBoy", deliveryBoySchema);
