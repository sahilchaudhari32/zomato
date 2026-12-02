const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const amqp = require("amqplib");

let channel;

const EXCHANGE = "zomato_events";
const QUEUE = "order_events";
const DELIVERY_QUEUE = "delivery_events";
const ORDER_STATUS_QUEUE = "order_status_events";

const connectRabbitMQ = async () => {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL);
    channel = await connection.createChannel();

    await channel.assertExchange(EXCHANGE, "topic", { durable: true });

    await channel.assertQueue(QUEUE, { durable: true });
    await channel.bindQueue(QUEUE, EXCHANGE, "order.*");

    await channel.assertQueue(DELIVERY_QUEUE, { durable: true });
    await channel.bindQueue(DELIVERY_QUEUE, EXCHANGE, "order.*");

    await channel.assertQueue(ORDER_STATUS_QUEUE, { durable: true });

    console.log("User Order Service connected to RabbitMQ");
  } catch (error) {
    console.error("RabbitMQ connection failed:", error.message);
    process.exit(1);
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
