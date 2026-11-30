const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const mongoose =
  require("mongoose");

const connectDB =
  async () => {
    try {
      await mongoose.connect(
        process.env.MONGO_URI
      );

      console.log(
        "MongoDB connected"
      );

    } catch (error) {
      console.error(
        "MongoDB connection failed:",
        error.message
      );

      process.exit(1);
    }
  };

module.exports =
  connectDB;