const express = require("express");
const controller = require("../controllers/deliveryController");
const auth = require("../middleware/auth");
const router = express.Router();

router.post("/register", controller.register);
router.post("/login", controller.login);
router.get("/online", controller.getOnlineDeliveryBoys); // service-to-service
router.post("/tasks/offer", controller.offerTask);       // service-to-service

router.get("/me", auth, controller.getProfile);
router.patch("/availability", auth, controller.setAvailability);
router.get("/tasks", auth, controller.getMyTasks);
router.post("/tasks/:taskId/respond", auth, controller.respondToTask);
router.patch("/tasks/:taskId/status", auth, controller.updateTaskStatus);

module.exports = router;
