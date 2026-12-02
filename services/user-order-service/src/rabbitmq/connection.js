const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const amqp = require("amqplib");

let channel = null;
let isConnecting = false;

const EXCHANGE = "zomato_events";
const QUEUE = "order_events";
const DELIVERY_QUEUE = "delivery_events";
const ORDER_STATUS_QUEUE = "order_status_events";

const connectRabbitMQ = async (onReady) => {
  if (isConnecting) return;
  isConnecting = true;

  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL, {
      heartbeat: 60
    });

    connection.on("error", (err) => {
      console.error("RabbitMQ connection error:", err.message);
    });

    connection.on("close", () => {
      console.warn("RabbitMQ connection closed. Reconnecting in 5s...");
      channel = null;
      isConnecting = false;
      setTimeout(() => connectRabbitMQ(onReady), 5000);
    });

    const ch = await connection.createChannel();
    ch.on("error", (err) => {
      console.error("RabbitMQ channel error:", err.message);
    });

    await ch.assertExchange(EXCHANGE, "topic", { durable: true });

    await ch.assertQueue(QUEUE, { durable: true });
    await ch.bindQueue(QUEUE, EXCHANGE, "order.*");

    await ch.assertQueue(DELIVERY_QUEUE, { durable: true });
    await ch.bindQueue(DELIVERY_QUEUE, EXCHANGE, "order.*");

    await ch.assertQueue(ORDER_STATUS_QUEUE, { durable: true });

    channel = ch;
    isConnecting = false;
    console.log("User Order Service connected to RabbitMQ");

    if (typeof onReady === "function") {
      onReady();
    }
  } catch (error) {
    isConnecting = false;
    console.error("RabbitMQ connection failed:", error.message, "- retrying in 5s");
    setTimeout(() => connectRabbitMQ(onReady), 5000);
  }
};

const getChannel = () => {
  return channel;
};

module.exports = {
  connectRabbitMQ,
  getChannel,
  EXCHANGE,
  QUEUE,
  DELIVERY_QUEUE,
  ORDER_STATUS_QUEUE
};
