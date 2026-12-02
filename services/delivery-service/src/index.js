const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const deliveryRoutes = require("./routes/deliveryRoute");

const app = express();

app.use(cors());
app.use(express.json());

connectDB();

app.use("/api/delivery-boys", deliveryRoutes);
app.use("/api/riders", deliveryRoutes);

const PORT = process.env.PORT || 5003;

app.listen(PORT, () => {
  console.log(`Delivery Service running on port ${PORT}`);
});
