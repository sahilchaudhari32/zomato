const jwt = require("jsonwebtoken");
const DeliveryBoy = require("../models/DeliveryBoy");

module.exports = async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const rider = await DeliveryBoy.findById(decoded.id).select("-password");

    if (!rider || decoded.tokenVersion !== rider.tokenVersion) {
      return res.status(401).json({ message: "Session expired or logged out" });
    }

    req.deliveryBoy = { id: rider._id.toString() };
    req.rider = rider;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};
