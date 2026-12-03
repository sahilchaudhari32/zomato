const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const DeliveryBoy = require("../models/DeliveryBoy");
const DeliveryTask = require("../models/DeliveryTask");
const publishDeliveryEvent = require("../rabbitmq/publisher");

const sanitizeRider = (rider) => {
  const obj = rider.toObject ? rider.toObject() : { ...rider };
  delete obj.password;
  return obj;
};

const transitionTaskStatus = async (req, res, { allowedFrom, nextStatus, timestampField, onComplete }) => {
  try {
    const task = await DeliveryTask.findOne({
      _id: req.params.taskId,
      deliveryBoy: req.deliveryBoy.id
    });

    if (!task) {
      return res.status(404).json({ message: "Delivery task not found" });
    }

    if (!allowedFrom.includes(task.status)) {
      return res.status(400).json({
        message: `Cannot transition from '${task.status}' to '${nextStatus}'`
      });
    }

    task.status = nextStatus;
    if (timestampField) {
      task[timestampField] = new Date();
    }
    await task.save();

    if (onComplete) {
      await onComplete(task);
    }

    return res.json({ message: `Status updated to ${nextStatus}`, task });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.registerRider = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({ message: "name, email, password, and phone are required" });
    }

    const existing = await DeliveryBoy.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: "Rider with this email already exists" });
    }

    const rider = await DeliveryBoy.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      phone
    });

    return res.status(201).json({
      message: "Rider registered successfully",
      rider: sanitizeRider(rider)
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.loginRider = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const rider = await DeliveryBoy.findOne({ email: email.toLowerCase().trim() });
    if (!rider || !(await bcrypt.compare(password, rider.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: rider._id, tokenVersion: rider.tokenVersion },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      token,
      rider: sanitizeRider(rider)
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.logoutRider = async (req, res) => {
  try {
    if (req.rider.availability === "busy") {
      return res.status(400).json({ message: "Cannot logout while on an active delivery" });
    }

    await DeliveryBoy.findByIdAndUpdate(req.deliveryBoy.id, {
      $inc: { tokenVersion: 1 },
      availability: "offline"
    });

    return res.json({ message: "Rider logged out successfully" });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getRiderProfile = async (req, res) => {
  try {
    return res.json({ rider: req.rider });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.goOnline = async (req, res) => {
  try {
    if (req.rider.availability === "busy") {
      return res.status(400).json({ message: "Rider is currently busy with an active delivery" });
    }

    req.rider.availability = "online";
    await req.rider.save();

    return res.json({ message: "Rider is now online", availability: req.rider.availability });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.goOffline = async (req, res) => {
  try {
    if (req.rider.availability === "busy") {
      return res.status(400).json({ message: "Cannot go offline while on an active delivery" });
    }

    req.rider.availability = "offline";
    await req.rider.save();

    return res.json({ message: "Rider is now offline", availability: req.rider.availability });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getRiderStatus = async (req, res) => {
  try {
    return res.json({
      availability: req.rider.availability,
      activeTask: req.rider.activeTask
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getRiderCurrentOrder = async (req, res) => {
  try {
    if (!req.rider.activeTask) {
      return res.json({ currentOrder: null });
    }

    const task = await DeliveryTask.findById(req.rider.activeTask);
    return res.json({ currentOrder: task || null });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getOfferedDeliveryRequests = async (req, res) => {
  try {
    const requests = await DeliveryTask.find({
      deliveryBoy: req.deliveryBoy.id,
      status: "offered"
    }).sort({ createdAt: -1 });

    return res.json({ requests });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getAllOfferedDeliveries = async (req, res) => {
  try {
    const filter = { status: "offered" };
    if (req.query.orderId) {
      filter.orderId = String(req.query.orderId);
    }

    const tasks = await DeliveryTask.find(filter)
      .populate("deliveryBoy", "name email phone availability")
      .sort({ createdAt: -1 });

    return res.json({ count: tasks.length, tasks });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getDeliveryByOrderId = async (req, res) => {
  try {
    const tasks = await DeliveryTask.find({
      orderId: String(req.params.orderId)
    })
      .populate("deliveryBoy", "name email phone availability")
      .sort({ createdAt: -1 });

    return res.json({ count: tasks.length, tasks });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.sendDeliveryRequest = async (req, res) => {
  try {
    const { deliveryBoyId, orderId, restaurantId, pickupAddress, deliveryAddress, items } = req.body;

    if (!orderId || !restaurantId || !pickupAddress || !deliveryAddress) {
      return res.status(400).json({
        message: "orderId, restaurantId, pickupAddress, and deliveryAddress are required"
      });
    }

    let rider;
    if (deliveryBoyId) {
      rider = await DeliveryBoy.findById(deliveryBoyId);
      if (!rider) {
        return res.status(404).json({ message: "Rider not found" });
      }
      if (rider.availability !== "online" || rider.activeTask !== null) {
        return res.status(400).json({
          message: `Rider '${rider.name}' is currently '${rider.availability}' and not available`
        });
      }
    } else {
      rider = await DeliveryBoy.findOne({ availability: "online", activeTask: null });
      if (!rider) {
        return res.status(400).json({ message: "No available online rider found" });
      }
    }

    const task = await DeliveryTask.create({
      deliveryBoy: rider._id,
      orderId,
      restaurantId,
      pickupAddress,
      deliveryAddress,
      items: Array.isArray(items) ? items : []
    });

    return res.status(201).json({
      message: "Delivery request sent to rider",
      task
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.acceptDelivery = async (req, res) => {
  try {
    const task = await DeliveryTask.findOne({
      _id: req.params.taskId,
      deliveryBoy: req.deliveryBoy.id,
      status: "offered"
    });

    if (!task) {
      return res.status(404).json({ message: "Offered delivery task not found" });
    }

    const rider = await DeliveryBoy.findOneAndUpdate(
      { _id: req.deliveryBoy.id, availability: "online", activeTask: null },
      { availability: "busy", activeTask: task._id },
      { new: true }
    );

    if (!rider) {
      return res.status(400).json({ message: "Rider must be online and free to accept a delivery" });
    }

    task.status = "accepted";
    task.responseAt = new Date();
    await task.save();

    publishDeliveryEvent({
      type: "delivery.accepted",
      orderId: task.orderId,
      deliveryBoyId: req.deliveryBoy.id,
      taskId: task._id
    });

    return res.json({ message: "Delivery accepted", task });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.rejectDelivery = async (req, res) => {
  try {
    const task = await DeliveryTask.findOne({
      _id: req.params.taskId,
      deliveryBoy: req.deliveryBoy.id,
      status: "offered"
    });

    if (!task) {
      return res.status(404).json({ message: "Offered delivery task not found" });
    }

    task.status = "declined";
    task.responseAt = new Date();
    await task.save();

    return res.json({ message: "Delivery rejected", task });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.cancelDeliveryAssignment = async (req, res) => {
  try {
    const cancellableStatuses = ["offered", "accepted", "picking_up", "arrived_at_restaurant"];
    const task = await DeliveryTask.findById(req.params.taskId);

    if (!task) {
      return res.status(404).json({ message: "Delivery task not found" });
    }

    if (!cancellableStatuses.includes(task.status)) {
      return res.status(400).json({
        message: `Cannot cancel delivery in '${task.status}' status`
      });
    }

    task.status = "cancelled";
    task.cancelledAt = new Date();
    await task.save();

    await DeliveryBoy.findOneAndUpdate(
      { _id: task.deliveryBoy, activeTask: task._id },
      { availability: "online", activeTask: null }
    );

    publishDeliveryEvent({
      type: "delivery.cancelled",
      orderId: task.orderId,
      deliveryBoyId: task.deliveryBoy,
      taskId: task._id
    });

    return res.json({ message: "Delivery assignment cancelled", task });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.startPickup = (req, res) =>
  transitionTaskStatus(req, res, {
    allowedFrom: ["accepted"],
    nextStatus: "picking_up",
    timestampField: "pickupStartedAt"
  });

exports.arriveAtRestaurant = (req, res) =>
  transitionTaskStatus(req, res, {
    allowedFrom: ["picking_up"],
    nextStatus: "arrived_at_restaurant",
    timestampField: "arrivedAtRestaurantAt"
  });

exports.confirmOrderPickup = (req, res) =>
  transitionTaskStatus(req, res, {
    allowedFrom: ["arrived_at_restaurant"],
    nextStatus: "picked_up",
    timestampField: "pickedUpAt",
    onComplete: async (task) => {
      publishDeliveryEvent({
        type: "delivery.picked_up",
        orderId: task.orderId,
        deliveryBoyId: req.deliveryBoy.id,
        taskId: task._id
      });
    }
  });

exports.startDelivery = (req, res) =>
  transitionTaskStatus(req, res, {
    allowedFrom: ["picked_up"],
    nextStatus: "out_for_delivery",
    timestampField: "deliveryStartedAt",
    onComplete: async (task) => {
      publishDeliveryEvent({
        type: "delivery.out_for_delivery",
        orderId: task.orderId,
        deliveryBoyId: req.deliveryBoy.id,
        taskId: task._id
      });
    }
  });

exports.arriveAtCustomer = (req, res) =>
  transitionTaskStatus(req, res, {
    allowedFrom: ["out_for_delivery"],
    nextStatus: "delivered",
    timestampField: "deliveredAt",
    onComplete: async (task) => {
      await DeliveryBoy.findByIdAndUpdate(req.deliveryBoy.id, {
        availability: "online",
        activeTask: null
      });
      publishDeliveryEvent({
        type: "delivery.delivered",
        orderId: task.orderId,
        deliveryBoyId: req.deliveryBoy.id,
        taskId: task._id
      });
    }
  });
