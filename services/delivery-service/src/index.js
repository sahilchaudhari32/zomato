const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { connectRabbitMQ } = require("./rabbitmq/connection");
const startConsumer = require("./rabbitmq/consumer");
const deliveryRoutes = require("./routes/deliveryRoute");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    service: "delivery-service",
    status: "OK"
  });
});

app.use("/api/delivery-boys", deliveryRoutes);
app.use("/api/riders", deliveryRoutes);

const PORT = process.env.PORT || 5003;

const startServer = async () => {
  try {
    await connectDB();
    await connectRabbitMQ();
    startConsumer();

    app.listen(PORT, () => {
      console.log(`Delivery Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start Delivery Service:", error.message);
    process.exit(1);
  }
};

startServer();
