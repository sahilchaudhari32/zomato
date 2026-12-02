const { getChannel, ORDER_STATUS_QUEUE } = require("./connection");

const publishDeliveryEvent = (event) => {
  const channel = getChannel();
  if (!channel) {
    console.warn("RabbitMQ channel not ready; skipping event:", event.type);
    return;
  }

  channel.sendToQueue(
    ORDER_STATUS_QUEUE,
    Buffer.from(JSON.stringify(event)),
    { persistent: true }
  );

  console.log("Delivery event published:", event.type, "orderId:", event.orderId);
};

module.exports = publishDeliveryEvent;
