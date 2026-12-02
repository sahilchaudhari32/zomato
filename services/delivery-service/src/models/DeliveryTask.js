
const mongoose = require("mongoose");

const deliveryTaskSchema = new mongoose.Schema({
  deliveryBoy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "DeliveryBoy",
    required: true
  },

  orderId: {
    type: String,
    required: true
  },

  restaurantId: {
    type: String,
    required: true
  },

  pickupAddress: {
    type: String,
    required: true
  },

  deliveryAddress: {
    type: String,
    required: true
  },

  items: [
    {
      name: String,
      quantity: Number
    }
  ],

  status: {
    type: String,
    enum: [
      "offered",
      "accepted",
      "declined",
      "picking_up",
      "arrived_at_restaurant",
      "picked_up",
      "out_for_delivery",
      "delivered",
      "cancelled"
    ],
    default: "offered"
  },

  responseAt: {
    type: Date,
    default: null
  },

  pickupStartedAt: {
    type: Date,
    default: null
  },

  arrivedAtRestaurantAt: {
    type: Date,
    default: null
  },

  pickedUpAt: {
    type: Date,
    default: null
  },

  deliveryStartedAt: {
    type: Date,
    default: null
  },

  deliveredAt: {
    type: Date,
    default: null
  },

  cancelledAt: {
    type: Date,
    default: null
  }

}, { timestamps: true });

module.exports = mongoose.model("DeliveryTask", deliveryTaskSchema);
