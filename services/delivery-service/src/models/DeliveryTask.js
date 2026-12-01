const mongoose = require("mongoose");

const deliveryTaskSchema = new mongoose.Schema({
  deliveryBoy: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryBoy", required: true },
  orderId: { type: String, required: true },
  restaurantId: { type: String, required: true },
  pickupAddress: { type: String, required: true },
  deliveryAddress: { type: String, required: true },
  items: { type: Array, default: [] },
  status: { type: String, enum: ["offered", "accepted", "declined", "picked_up", "delivered", "cancelled"], default: "offered" },
  responseAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model("DeliveryTask", deliveryTaskSchema);
