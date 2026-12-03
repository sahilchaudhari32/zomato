const DeliveryBoy = require("../models/DeliveryBoy");
const DeliveryTask = require("../models/DeliveryTask");
const { getChannel, DELIVERY_QUEUE } = require("./connection");

const RESTAURANT_SERVICE_URL =
  process.env.RESTAURANT_SERVICE_URL || "http://localhost:5002";

const fetchPickupAddress = async (restaurantId) => {
  try {
    const res = await fetch(`${RESTAURANT_SERVICE_URL}/api/restaurants/${restaurantId}`);
    if (!res.ok) return "Restaurant Address";
    const data = await res.json();
    const restaurant = data.restaurant || data;
    return restaurant.address || restaurant.location || restaurant.name || "Restaurant Address";
  } catch {
    return "Restaurant Address";
  }
};

const handleOrderCreated = async (event) => {
  const existingTask = await DeliveryTask.findOne({
    orderId: String(event.orderId),
    status: { $nin: ["declined", "cancelled"] }
  });

  if (existingTask) {
    console.log(`Delivery task already exists for order ${event.orderId}`);
    return;
  }

  const rider = await DeliveryBoy.findOne({
    availability: "online",
    activeTask: null
  });

  if (!rider) {
    console.log(`No online rider available for order ${event.orderId}`);
    return;
  }

  const pickupAddress = await fetchPickupAddress(event.restaurantId);

  const task = await DeliveryTask.create({
    deliveryBoy: rider._id,
    orderId: String(event.orderId),
    restaurantId: String(event.restaurantId),
    pickupAddress,
    deliveryAddress: event.deliveryAddress || "Customer Address",
    items: Array.isArray(event.items) ? event.items : []
  });

  console.log(`Auto-offered order ${event.orderId} to rider ${rider._id} (task ${task._id})`);
};

const handleOrderCancelled = async (event) => {
  const cancellable = ["offered", "accepted", "picking_up", "arrived_at_restaurant"];
  const task = await DeliveryTask.findOne({
    orderId: String(event.orderId),
    status: { $in: cancellable }
  });

  if (!task) return;

  task.status = "cancelled";
  task.cancelledAt = new Date();
  await task.save();

  await DeliveryBoy.findOneAndUpdate(
    { _id: task.deliveryBoy, activeTask: task._id },
    { availability: "online", activeTask: null }
  );

  console.log(`Cancelled delivery task ${task._id} for cancelled order ${event.orderId}`);
};

const startConsumer = () => {
  const channel = getChannel();
  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  channel.consume(DELIVERY_QUEUE, async (message) => {
    if (!message) return;

    try {
      const event = JSON.parse(message.content.toString());

      if (event.type === "order.created") {
        await handleOrderCreated(event);
      } else if (event.type === "order.cancelled") {
        await handleOrderCancelled(event);
      }

      channel.ack(message);
    } catch (error) {
      console.error("Delivery event processing failed:", error.message);
      channel.nack(message, false, false);
    }
  });

  console.log("Delivery Service listening for order events");
};

module.exports = startConsumer;
