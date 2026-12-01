const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const DeliveryBoy = require("../models/DeliveryBoy");
const DeliveryTask = require("../models/DeliveryTask");

// POST /api/delivery-boys/register
exports.register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password || !phone) {
      return res.status(400).json({ message: "name, email, password and phone are required" });
    }
    if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" });
    const normalizedEmail = email.toLowerCase().trim();
    if (await DeliveryBoy.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: "Email already registered" });
    }
    const deliveryBoy = await DeliveryBoy.create({
      name, email: normalizedEmail, phone, password: await bcrypt.hash(password, 10)
    });
    return res.status(201).json({
      message: "Delivery boy registered",
      deliveryBoy: { id: deliveryBoy._id, name, email: deliveryBoy.email, phone, availability: deliveryBoy.availability }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email already registered" });
    console.error("Delivery boy register:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/delivery-boys/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "email and password are required" });
    const boy = await DeliveryBoy.findOne({ email: email.toLowerCase().trim() });
    if (!boy || !(await bcrypt.compare(password, boy.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    const token = jwt.sign({ id: boy._id, email: boy.email, role: "deliveryBoy" }, process.env.JWT_SECRET, { expiresIn: "1d" });
    res.json({
      message: "Login successful",
      token,
      deliveryBoy: { id: boy._id, name: boy.name, email: boy.email, phone: boy.phone, availability: boy.availability }
    });
  } catch (error) {
    console.error("Delivery boy login:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/delivery-boys/me
exports.getProfile = async (req, res) => {
  const boy = await DeliveryBoy.findById(req.deliveryBoy.id).select("-password");
  if (!boy) return res.status(404).json({ message: "Delivery boy not found" });
  res.json({ deliveryBoy: boy });
};

// PATCH /api/delivery-boys/availability
exports.setAvailability = async (req, res) => {
  try {
    const { availability } = req.body;
    if (!["online", "offline"].includes(availability)) {
      return res.status(400).json({ message: "availability must be online or offline" });
    }
    const boy = await DeliveryBoy.findById(req.deliveryBoy.id);
    if (!boy) return res.status(404).json({ message: "Delivery boy not found" });
    if (boy.availability === "busy") return res.status(409).json({ message: "Finish your active delivery before changing availability" });
    boy.availability = availability;
    await boy.save();
    res.json({ message: `You are now ${availability}`, availability: boy.availability });
  } catch (error) {
    console.error("Availability update:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/delivery-boys/tasks (current delivery boy's offers/tasks)
exports.getMyTasks = async (req, res) => {
  try {
    const tasks = await DeliveryTask.find({ deliveryBoy: req.deliveryBoy.id }).sort({ createdAt: -1 });
    res.json({ tasks });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/delivery-boys/tasks/:taskId/respond { action: "accept" | "decline" }
exports.respondToTask = async (req, res) => {
  const { action } = req.body;
  if (!["accept", "decline"].includes(action)) return res.status(400).json({ message: "action must be accept or decline" });

  try {
    const task = await DeliveryTask.findOne({ _id: req.params.taskId, deliveryBoy: req.deliveryBoy.id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "offered") return res.status(409).json({ message: `Task is already ${task.status}` });

    if (action === "decline") {
      task.status = "declined";
      task.responseAt = new Date();
      await task.save();
      return res.json({ message: "Task declined", task });
    }

    // Atomic claim: only one offered task can be accepted while boy is online.
    const boy = await DeliveryBoy.findOneAndUpdate(
      { _id: req.deliveryBoy.id, availability: "online", activeTask: null },
      { $set: { availability: "busy", activeTask: task._id } },
      { new: true }
    );
    if (!boy) return res.status(409).json({ message: "You are not available to accept a task" });

    task.status = "accepted";
    task.responseAt = new Date();
    await task.save();
    return res.json({ message: "Task accepted. You are now busy.", task, availability: boy.availability });
  } catch (error) {
    console.error("Respond task:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/delivery-boys/tasks/:taskId/status { status: "picked_up" | "delivered" }
exports.updateTaskStatus = async (req, res) => {
  const { status } = req.body;
  if (!["picked_up", "delivered"].includes(status)) return res.status(400).json({ message: "status must be picked_up or delivered" });
  try {
    const task = await DeliveryTask.findOne({ _id: req.params.taskId, deliveryBoy: req.deliveryBoy.id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    const allowed = (task.status === "accepted" && status === "picked_up") || (task.status === "picked_up" && status === "delivered");
    if (!allowed) return res.status(409).json({ message: `Cannot change task from ${task.status} to ${status}` });
    task.status = status;
    await task.save();

    if (status === "delivered") {
      await DeliveryBoy.findByIdAndUpdate(req.deliveryBoy.id, { $set: { availability: "online", activeTask: null } });
    }
    res.json({ message: status === "delivered" ? "Delivery completed. You are available again." : "Order picked up", task, availability: status === "delivered" ? "online" : "busy" });
  } catch (error) {
    console.error("Task status update:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Internal restaurant-service API: list online boys
exports.getOnlineDeliveryBoys = async (req, res) => {
  try {
    const boys = await DeliveryBoy.find({ availability: "online", activeTask: null }).select("name phone availability");
    res.json({ deliveryBoys: boys });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Internal restaurant-service API: offer a task to one online boy
exports.offerTask = async (req, res) => {
  try {
    const { deliveryBoyId, orderId, restaurantId, pickupAddress, deliveryAddress, items } = req.body;
    if (!deliveryBoyId || !orderId || !restaurantId || !pickupAddress || !deliveryAddress) {
      return res.status(400).json({ message: "deliveryBoyId, orderId, restaurantId, pickupAddress and deliveryAddress are required" });
    }
    const boy = await DeliveryBoy.findOne({ _id: deliveryBoyId, availability: "online", activeTask: null });
    if (!boy) return res.status(409).json({ message: "Delivery boy is not currently available" });
    const task = await DeliveryTask.create({ deliveryBoy: boy._id, orderId, restaurantId, pickupAddress, deliveryAddress, items: items || [] });
    res.status(201).json({ message: "Delivery task offered. Waiting for delivery boy response.", task });
  } catch (error) {
    console.error("Offer task:", error);
    res.status(500).json({ message: "Server error" });
  }
};
