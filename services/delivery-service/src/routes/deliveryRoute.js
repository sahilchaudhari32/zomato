const router = require("express").Router();
const auth = require("../middleware/auth");
const controller = require("../controllers/deliveryController");

router.post("/register", controller.registerRider);
router.post("/login", controller.loginRider);
router.post("/logout", auth, controller.logoutRider);
router.get("/profile", auth, controller.getRiderProfile);

router.patch("/status/online", auth, controller.goOnline);
router.patch("/status/offline", auth, controller.goOffline);
router.get("/status", auth, controller.getRiderStatus);

router.get("/orders/current", auth, controller.getRiderCurrentOrder);
router.get("/delivery/requests", auth, controller.getOfferedDeliveryRequests);
router.get("/delivery/offered", controller.getAllOfferedDeliveries);
router.get("/delivery/order/:orderId", controller.getDeliveryByOrderId);

router.post("/delivery/request", controller.sendDeliveryRequest);
router.post("/delivery/:taskId/accept", auth, controller.acceptDelivery);
router.post("/delivery/:taskId/reject", auth, controller.rejectDelivery);
router.post("/delivery/:taskId/cancel", controller.cancelDeliveryAssignment);

router.patch("/delivery/:taskId/start-pickup", auth, controller.startPickup);
router.patch("/delivery/:taskId/arrive-restaurant", auth, controller.arriveAtRestaurant);
router.patch("/delivery/:taskId/confirm-pickup", auth, controller.confirmOrderPickup);
router.patch("/delivery/:taskId/start-delivery", auth, controller.startDelivery);
router.patch("/delivery/:taskId/arrive-customer", auth, controller.arriveAtCustomer);

module.exports = router;
