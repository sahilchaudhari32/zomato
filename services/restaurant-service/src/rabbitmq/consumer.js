const RestaurantOrder = require("../models/RestaurantOrder");
const { getChannel, QUEUE } = require("./connection");

const handleOrderCreated = async (event) => {
  const orderId = String(event.orderId);
  const transaction = event.transaction || {
    amount: Number(event.totalAmount) || 0,
    status: "paid",
    method: event.paymentMethod || "online",
    transactionId: event.transactionId || `TXN-${orderId}`
  };

  await RestaurantOrder.findOneAndUpdate(
    { orderId },
    {
      $setOnInsert: {
        orderId,
        restaurantId: String(event.restaurantId),
        userId: event.userId ? String(event.userId) : undefined,
        items: Array.isArray(event.items) ? event.items : [],
        status: "underCook",
        transaction,
        address: event.deliveryAddress || "Customer Address"
      }
    },
    { upsert: true, new: true }
  );

  console.log(`Saved order ${orderId} for restaurant ${event.restaurantId}`);
};

const handleOrderCancelled = async (event) => {
  const orderId = String(event.orderId);
  await RestaurantOrder.findOneAndUpdate(
    { orderId },
    { status: "uncomplete" }
  );
  console.log(`Marked order ${orderId} as uncomplete`);
};

const startConsumer = () => {
  const channel = getChannel();

  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  channel.consume(QUEUE, async (message) => {
    if (!message) {
      return;
    }

    try {
      const event = JSON.parse(message.content.toString());

      console.log("\n========== RabbitMQ Event ==========");
      console.log("Event:", event.type);
      console.log("Order ID:", event.orderId);
      console.log("Restaurant ID:", event.restaurantId);
      console.log("====================================\n");

      if (event.type === "order.created") {
        await handleOrderCreated(event);
      } else if (event.type === "order.cancelled") {
        await handleOrderCancelled(event);
      }

      channel.ack(message);
    } catch (error) {
      console.error("Event processing failed:", error.message);
      channel.nack(message, false, false);
    }
  });

  console.log("Restaurant Service listening for order events");
};

module.exports = startConsumer;
