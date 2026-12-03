const mongoose = require("mongoose");

const restaurantOrderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    restaurantId: {
      type: String,
      required: true,
      index: true
    },

    userId: {
      type: String
    },

    items: {
      type: Array,
      default: []
    },

    status: {
      type: String,
      enum: ["complete", "uncomplete", "underCook"],
      default: "underCook"
    },

    transaction: {
      amount: {
        type: Number,
        required: true
      },
      status: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "paid"
      },
      method: {
        type: String,
        default: "online"
      },
      transactionId: {
        type: String
      }
    },

    address: {
      type: String,
      required: true,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("RestaurantOrder", restaurantOrderSchema);
