# Zomato Microservices Backend

An event-driven food delivery backend inspired by Zomato, built with **Node.js**, **Express 5**, **PostgreSQL**, **MongoDB**, and **RabbitMQ**, fronted by a centralized **API Gateway**.

---

## PostMan Documentation : *https://zomato-449975.docs.buildwithfern.com/*

## Architecture Overview

```mermaid
flowchart LR
    Client([Client]) --> GW[API Gateway :4000]

    GW -->|/api/auth, /api/orders| UOS[User & Order Service :5001]
    GW -->|/api/restaurants| RS[Restaurant Service :5002]
    GW -->|/api/riders, /api/delivery-boys| DS[Delivery Service :5003]

    UOS --> PG[(PostgreSQL)]
    RS --> MONGO_R[(MongoDB)]
    DS --> MONGO_D[(MongoDB)]

    UOS -- "order.* (zomato_events)" --> RMQ((RabbitMQ))
    RMQ -- "order_events" --> RS
    RMQ -- "delivery_events" --> DS
    DS -- "order_status_events" --> RMQ
    RMQ -- "delivery.*" --> UOS
```

### Services

| Component | Path | Default Port | Database | Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| **API Gateway** | `api-gateway/` | `4000` | — | Proxies incoming `/api/*` traffic to downstream services via `http-proxy-middleware`. |
| **User & Order Service** | `services/user-order-service/` | `5001` | PostgreSQL | User registration/login (JWT) and order creation, listing, cancellation, and status tracking. |
| **Restaurant Service** | `services/restaurant-service/` | `5002` | MongoDB | Restaurant profiles, menus/food items, and order event logging. |
| **Delivery Service** | `services/delivery-service/` | `5003` | MongoDB | Rider authentication, online/offline availability, auto-assignment, and delivery lifecycle tracking. |

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express `^5.3.0`
- **API Gateway:** `http-proxy-middleware`
- **Databases:** PostgreSQL (`pg`), MongoDB (`mongoose`)
- **Message Broker:** RabbitMQ (`amqplib`)
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`

---

## Project Structure

```text
zomato/
├── api-gateway/
│   ├── .env
│   ├── package.json
│   └── src/
│       └── server.js
└── services/
    ├── user-order-service/
    │   ├── .env
    │   ├── package.json
    │   └── src/
    │       ├── config/db.js
    │       ├── controllers/
    │       ├── middleware/auth.js
    │       ├── rabbitmq/
    │       ├── routes/
    │       └── server.js
    ├── restaurant-service/
    │   ├── .env
    │   ├── package.json
    │   └── src/
    │       ├── config/db.js
    │       ├── controllers/
    │       ├── models/
    │       ├── rabbitmq/
    │       ├── routes/
    │       └── server.js
    └── delivery-service/
        ├── .env
        ├── package.json
        └── src/
            ├── config/db.js
            ├── controllers/
            ├── middleware/auth.js
            ├── models/
            ├── rabbitmq/
            ├── routes/
            └── index.js
```

---

## Event-Driven Messaging (RabbitMQ)

- **Topic Exchange:** `zomato_events` (`durable: true`)
- **Queues:**
  - `order_events` — bound to `order.*` on `zomato_events` (consumed by **Restaurant Service**)
  - `delivery_events` — bound to `order.*` on `zomato_events` (consumed by **Delivery Service**)
  - `order_status_events` — direct queue for delivery status updates (published by **Delivery Service**, consumed by **User & Order Service**)

### Order & Delivery Status Sync

1. When an order is placed or cancelled, **User & Order Service** publishes `order.created` or `order.cancelled` to `zomato_events`.
2. **Delivery Service** consumes `order.created`, finds an available `online` rider with no active task, fetches the restaurant's pickup address from **Restaurant Service**, and creates a `DeliveryTask` (`offered`). On `order.cancelled`, any active cancellable task is cancelled and the rider is freed.
3. As the rider progresses through the delivery, **Delivery Service** publishes events to `order_status_events`, which **User & Order Service** consumes to update the PostgreSQL `orders.status` column:

| Delivery Event | Order Status (`orders.status`) |
| :--- | :--- |
| `delivery.accepted` | `RIDER_ASSIGNED` |
| `delivery.picked_up` | `PICKED_UP` |
| `delivery.out_for_delivery` | `OUT_FOR_DELIVERY` |
| `delivery.delivered` | `DELIVERED` |
| `delivery.cancelled` | `PLACED` |

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended)
- **PostgreSQL** (running locally or remotely; `users` and `orders` tables are auto-created on startup by `user-order-service`)
- **MongoDB** (local instance or MongoDB Atlas)
- **RabbitMQ** (local instance or CloudAMQP)

### 1. Install Dependencies

Install dependencies in the API Gateway and each microservice:

```bash
cd api-gateway && npm install
cd ../services/user-order-service && npm install
cd ../restaurant-service && npm install
cd ../delivery-service && npm install
```

### 2. Configure Environment Variables

Create or update the `.env` file inside each directory using the templates below.

**`api-gateway/.env`**
```env
PORT=4000
USER_ORDER_SERVICE_URL=http://localhost:5001
RESTAURANT_SERVICE_URL=http://localhost:5002
DELIVERY_SERVICE_URL=http://localhost:5003
```

**`services/user-order-service/.env`**
```env
PORT=5001
DB_NAME=zomato_users
DB_USER=postgres
DB_PASSWORD=<your_postgres_password>
DB_HOST=localhost
DB_PORT=5432
JWT_SECRET=<your_jwt_secret>
RABBITMQ_URL=<your_rabbitmq_url>
```

**`services/restaurant-service/.env`**
```env
PORT=5002
MONGO_URI=<your_mongodb_uri>
RABBITMQ_URL=<your_rabbitmq_url>
```

**`services/delivery-service/.env`**
```env
PORT=5003
MONGO_URI=<your_mongodb_uri>
JWT_SECRET=<your_jwt_secret>
RESTAURANT_SERVICE_URL=http://localhost:5002
RABBITMQ_URL=<your_rabbitmq_url>
```

### 3. Run the Services

Start each service in its own terminal (use `npm run dev` for `nodemon` auto-reload or `npm start` for production):

```bash
# Terminal 1 - User & Order Service
cd services/user-order-service
npm run dev

# Terminal 2 - Restaurant Service
cd services/restaurant-service
npm run dev

# Terminal 3 - Delivery Service
cd services/delivery-service
npm run dev

# Terminal 4 - API Gateway
cd api-gateway
npm run dev
```

Verify health checks:
- Gateway: `GET http://localhost:4000/health`
- User & Order Service: `GET http://localhost:5001/health`
- Restaurant Service: `GET http://localhost:5002/health`
- Delivery Service: `GET http://localhost:5003/health`

---

## API Reference (via API Gateway `http://localhost:4000`)

Protected endpoints require `Authorization: Bearer <token>`.

### Auth (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | Register a new customer |
| `POST` | `/api/auth/login` | No | Log in and receive a JWT |

### Orders (`/api/orders`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | Yes | Place a new order (publishes `order.created`) |
| `GET` | `/api/orders` | Yes | List orders for the authenticated user |
| `GET` | `/api/orders/:id` | Yes | Get details for a specific order |
| `PATCH` | `/api/orders/:id/cancel` | Yes | Cancel an order (publishes `order.cancelled`) |

### Restaurants & Menu (`/api/restaurants`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/restaurants` | No | Create a restaurant |
| `GET` | `/api/restaurants` | No | List all restaurants |
| `GET` | `/api/restaurants/:id` | No | Get a restaurant by ID |
| `POST` | `/api/restaurants/:restaurantId/foods` | No | Add a food item to a restaurant's menu |
| `GET` | `/api/restaurants/:restaurantId/foods` | No | List food items for a restaurant |

### Delivery & Riders (`/api/riders` or `/api/delivery-boys`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/riders/register` | No | Register a delivery rider |
| `POST` | `/api/riders/login` | No | Rider login and JWT generation |
| `POST` | `/api/riders/logout` | Yes | Log out rider |
| `GET` | `/api/riders/profile` | Yes | Get authenticated rider profile |
| `PATCH` | `/api/riders/status/online` | Yes | Set rider availability to `online` |
| `PATCH` | `/api/riders/status/offline` | Yes | Set rider availability to `offline` |
| `GET` | `/api/riders/status` | Yes | Get current rider availability status |
| `GET` | `/api/riders/orders/current` | Yes | Get the rider's active/offered delivery task |
| `POST` | `/api/riders/delivery/request` | No | Manually dispatch a delivery request to a rider |
| `POST` | `/api/riders/delivery/:taskId/accept` | Yes | Accept an offered delivery task |
| `POST` | `/api/riders/delivery/:taskId/reject` | Yes | Reject an offered delivery task |
| `POST` | `/api/riders/delivery/:taskId/cancel` | No | Cancel a delivery assignment |
| `PATCH` | `/api/riders/delivery/:taskId/start-pickup` | Yes | Mark rider heading to restaurant |
| `PATCH` | `/api/riders/delivery/:taskId/arrive-restaurant` | Yes | Mark rider arrived at restaurant |
| `PATCH` | `/api/riders/delivery/:taskId/confirm-pickup` | Yes | Confirm food pickup (`PICKED_UP`) |
| `PATCH` | `/api/riders/delivery/:taskId/start-delivery` | Yes | Start delivery to customer (`OUT_FOR_DELIVERY`) |
| `PATCH` | `/api/riders/delivery/:taskId/arrive-customer` | Yes | Complete delivery (`DELIVERED`) |
