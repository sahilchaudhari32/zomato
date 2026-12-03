const express = require("express");
const auth = require("../middleware/auth");

const {
  registerRestaurant,
  loginRestaurant,
  getRestaurantOrders,
  updateRestaurantOrderStatus,
  createRestaurant,
  getRestaurants,
  getRestaurantById
} = require("../controllers/restaurantController");

const router = express.Router();

router.post("/register", registerRestaurant);
router.post("/login", loginRestaurant);

router.get("/orders", auth, getRestaurantOrders);
router.patch("/orders/:orderId/status", auth, updateRestaurantOrderStatus);

router.post("/", createRestaurant);
router.get("/", getRestaurants);
router.get("/:id", getRestaurantById);

module.exports = router;
