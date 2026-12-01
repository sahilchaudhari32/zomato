const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const deliveryRoutes = require("./routes/deliveryRoute");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => res.json({ service: "delivery-service", status: "OK" }));
app.use("/api/delivery-boys", deliveryRoutes);

const PORT = process.env.DELIVERY_SERVICE_PORT || process.env.PORT || 5003;

async function start() {
  await connectDB();
  app.listen(PORT, () => console.log(`Delivery Service running on port ${PORT}`));
}
start().catch((error) => {
  console.error("Delivery service startup failed:", error.message);
  process.exit(1);
});
