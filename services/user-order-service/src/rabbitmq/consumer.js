const { pool } = require("../config/db");
const { getChannel, ORDER_STATUS_QUEUE } = require("./connection");

const STATUS_MAP = {
  "delivery.accepted": "RIDER_ASSIGNED",
  "delivery.picked_up": "PICKED_UP",
  "delivery.out_for_delivery": "OUT_FOR_DELIVERY",
  "delivery.delivered": "DELIVERED",
  "delivery.cancelled": "PLACED"
};

const startConsumer = () => {
  const channel = getChannel();
  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  channel.consume(ORDER_STATUS_QUEUE, async (message) => {
    if (!message) return;

    try {
      const event = JSON.parse(message.content.toString());
      const nextStatus = STATUS_MAP[event.type];

      if (nextStatus && event.orderId) {
        await pool.query(
          "UPDATE orders SET status = $1 WHERE id = $2",
          [nextStatus, event.orderId]
        );
        console.log(`Order ${event.orderId} status updated to ${nextStatus} (${event.type})`);
      }

      channel.ack(message);
    } catch (error) {
      console.error("Failed to process order status event:", error.message);
      channel.nack(message, false, false);
    }
  });

  console.log("User Order Service listening for delivery status events");
};

module.exports = startConsumer;
