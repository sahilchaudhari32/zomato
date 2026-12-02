const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const express = require("express");
const cors = require("cors");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();

app.use(cors());

app.get("/health", (req, res) => {
  res.json({
    service: "api-gateway",
    status: "OK"
  });
});

const USER_ORDER_SERVICE_URL =
  process.env.USER_ORDER_SERVICE_URL || "http://localhost:5001";
const RESTAURANT_SERVICE_URL =
  process.env.RESTAURANT_SERVICE_URL || "http://localhost:5002";
const DELIVERY_SERVICE_URL =
  process.env.DELIVERY_SERVICE_URL || "http://localhost:5003";

// User + Auth Service (handles /api/auth/*)
app.use(
  createProxyMiddleware({
    target: USER_ORDER_SERVICE_URL,
    changeOrigin: true,
    pathFilter: "/api/auth",
    on: {
      error: (err, req, res) => {
        console.error("Auth proxy error:", err.message);
        if (!res.headersSent) {
          res.status(502).json({
            message: "User/Auth service unavailable",
            error: err.message
          });
        }
      }
    }
  })
);

// Order Service (handles /api/orders/*)
app.use(
  createProxyMiddleware({
    target: USER_ORDER_SERVICE_URL,
    changeOrigin: true,
    pathFilter: "/api/orders",
    on: {
      error: (err, req, res) => {
        console.error("Order proxy error:", err.message);
        if (!res.headersSent) {
          res.status(502).json({
            message: "Order service unavailable",
            error: err.message
          });
        }
      }
    }
  })
);

// Restaurant Service (handles /api/restaurants/*)
app.use(
  createProxyMiddleware({
    target: RESTAURANT_SERVICE_URL,
    changeOrigin: true,
    pathFilter: "/api/restaurants",
    on: {
      error: (err, req, res) => {
        console.error("Restaurant proxy error:", err.message);
        if (!res.headersSent) {
          res.status(502).json({
            message: "Restaurant service unavailable",
            error: err.message
          });
        }
      }
    }
  })
);

// Delivery Service (handles /api/riders/* and /api/delivery-boys/*)
app.use(
  createProxyMiddleware({
    target: DELIVERY_SERVICE_URL,
    changeOrigin: true,
    pathFilter: ["/api/riders", "/api/delivery-boys"],
    on: {
      error: (err, req, res) => {
        console.error("Delivery proxy error:", err.message);
        if (!res.headersSent) {
          res.status(502).json({
            message: "Delivery service unavailable",
            error: err.message
          });
        }
      }
    }
  })
);

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});
