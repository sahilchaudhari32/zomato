const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Restaurant = require("../models/Restaurant");
const RestaurantOrder = require("../models/RestaurantOrder");

const sanitizeRestaurant = (restaurant) => {
  const obj = restaurant.toObject ? restaurant.toObject() : { ...restaurant };
  delete obj.password;
  return obj;
};

// REGISTER RESTAURANT
const registerRestaurant = async (req, res) => {
  try {
    const { name, email, password, address } = req.body || {};

    if (!name || !email || !password || !address) {
      return res.status(400).json({
        message: "name, email, password, and address are required"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await Restaurant.findOne({ email: normalizedEmail });

    if (existing) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const restaurant = await Restaurant.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      address: address.trim()
    });

    return res.status(201).json({
      message: "Restaurant registered successfully",
      restaurant: sanitizeRestaurant(restaurant)
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error"
    });
  }
};

// LOGIN RESTAURANT
const loginRestaurant = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        message: "email and password are required"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const restaurant = await Restaurant.findOne({ email: normalizedEmail });

    if (!restaurant || !restaurant.password) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const passwordMatch = await bcrypt.compare(password, restaurant.password);
    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      {
        id: restaurant._id,
        email: restaurant.email,
        role: "restaurant"
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      message: "Login successful",
      token,
      restaurant: sanitizeRestaurant(restaurant)
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error"
    });
  }
};

// GET PARTICULAR RESTAURANT ORDERS (JWT protected)
const getRestaurantOrders = async (req, res) => {
  try {
    const restaurantId = String(req.restaurant.id);
    const userOrderServiceUrl =
      process.env.USER_ORDER_SERVICE_URL || "http://localhost:5001";

    // Sync any orders from user-order-service (covers orders created while RabbitMQ was down or before service restart)
    try {
      const response = await fetch(
        `${userOrderServiceUrl}/api/orders/internal/restaurant/${restaurantId}`,
        { signal: AbortSignal.timeout(2500) }
      );
      if (response.ok) {
        const data = await response.json();
        const pgOrders = Array.isArray(data.orders) ? data.orders : [];
        for (const pgOrder of pgOrders) {
          const orderId = String(pgOrder.id);
          await RestaurantOrder.findOneAndUpdate(
            { orderId },
            {
              $setOnInsert: {
                orderId,
                restaurantId: String(pgOrder.restaurant_id),
                userId: pgOrder.user_id ? String(pgOrder.user_id) : undefined,
                items: Array.isArray(pgOrder.items) ? pgOrder.items : [],
                status: pgOrder.status === "CANCELLED" ? "uncomplete" : "underCook",
                transaction: {
                  amount: Number(pgOrder.total_amount) || 0,
                  status: "paid",
                  method: "online",
                  transactionId: `TXN-${orderId}`
                },
                address: pgOrder.delivery_address || "Customer Address"
              }
            },
            { upsert: true }
          );
        }
      }
    } catch (syncError) {
      console.warn("Order sync from user-order-service skipped:", syncError.message);
    }

    const orders = await RestaurantOrder.find({
      restaurantId
    }).sort({ createdAt: -1 });

    const formattedOrders = orders.map((order) => ({
      id: order._id,
      orderId: order.orderId,
      status: order.status,
      transaction: order.transaction,
      address: order.address,
      items: order.items,
      createdAt: order.createdAt
    }));

    return res.json({
      restaurantId: req.restaurant.id,
      count: formattedOrders.length,
      orders: formattedOrders
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error"
    });
  }
};

// UPDATE RESTAURANT ORDER STATUS (JWT protected)
const updateRestaurantOrderStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    const allowedStatuses = ["complete", "uncomplete", "underCook"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${allowedStatuses.join(", ")}`
      });
    }

    const order = await RestaurantOrder.findOneAndUpdate(
      {
        orderId: String(req.params.orderId),
        restaurantId: String(req.restaurant.id)
      },
      { status },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found for this restaurant"
      });
    }

    return res.json({
      message: "Order status updated",
      order: {
        id: order._id,
        orderId: order.orderId,
        status: order.status,
        transaction: order.transaction,
        address: order.address,
        items: order.items,
        createdAt: order.createdAt
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error"
    });
  }
};

// CREATE RESTAURANT (single object or bulk array)
const createRestaurant = async (req, res) => {
  try {
    if (Array.isArray(req.body)) {
      if (req.body.length === 0) {
        return res.status(400).json({
          message: "At least one restaurant is required"
        });
      }

      const payload = [];
      for (let i = 0; i < req.body.length; i++) {
        const item = req.body[i];
        const name = item?.name?.trim();
        const address = item?.address?.trim();

        if (!name || !address) {
          return res.status(400).json({
            message: `Name and address are required for item at index ${i}`
          });
        }

        payload.push({ name, address });
      }

      const restaurants = await Restaurant.insertMany(payload);

      return res.status(201).json({
        message: "Restaurants created",
        count: restaurants.length,
        restaurants
      });
    }

    const { name, address } = req.body || {};

    if (!name || !address) {
      return res.status(400).json({
        message: "Name and address are required"
      });
    }

    const restaurant = await Restaurant.create({
      name,
      address
    });

    return res.status(201).json({
      message: "Restaurant created",
      restaurant
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Server error"
    });
  }
};

// GET RESTAURANTS
const getRestaurants = async (req, res) => {
  try {
    const restaurants = await Restaurant.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.json({
      restaurants
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error"
    });
  }
};

// GET ONE RESTAURANT
const getRestaurantById = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id).select("-password");

    if (!restaurant) {
      return res.status(404).json({
        message: "Restaurant not found"
      });
    }

    res.json({
      restaurant
    });
  } catch (error) {
    return res.status(400).json({
      message: "Invalid restaurant ID"
    });
  }
};

module.exports = {
  registerRestaurant,
  loginRestaurant,
  getRestaurantOrders,
  updateRestaurantOrderStatus,
  createRestaurant,
  getRestaurants,
  getRestaurantById
};
