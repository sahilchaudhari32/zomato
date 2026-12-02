const Restaurant = require("../models/Restaurant");
const Food = require("../models/Food");

// CREATE FOOD (supports raw array, { foods: [...] }, or single { name, price })
const createFood = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
    }

    let foods;
    if (Array.isArray(req.body)) {
      foods = req.body;
    } else if (Array.isArray(req.body?.foods)) {
      foods = req.body.foods;
    } else if (req.body && (req.body.name !== undefined || req.body.price !== undefined)) {
      foods = [req.body];
    }

    if (!Array.isArray(foods) || foods.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Foods must be a non-empty array or valid food object"
      });
    }

    for (let i = 0; i < foods.length; i++) {
      const { name, price } = foods[i] || {};

      if (
        !name ||
        typeof name !== "string" ||
        !name.trim() ||
        typeof price !== "number" ||
        !Number.isFinite(price) ||
        price < 0
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid food data at index ${i}`
        });
      }
    }

    const foodData = foods.map((food) => ({
      restaurantId,
      name: food.name.trim(),
      price: food.price
    }));

    const createdFoods = await Food.insertMany(foodData);

    return res.status(201).json({
      success: true,
      message: "Foods created successfully",
      total: createdFoods.length,
      foods: createdFoods
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Food creation failed"
    });
  }
};

// GET FOOD
const getFoods = async (req, res) => {
  try {
    const foods = await Food.find({
      restaurantId: req.params.restaurantId
    }).sort({
      createdAt: -1
    });

    res.json({
      foods
    });
  } catch (error) {
    console.error(error);

    res.status(400).json({
      message: "Invalid restaurant ID"
    });
  }
};

module.exports = {
  createFood,
  createBulkFood: createFood,
  getFoods
};
