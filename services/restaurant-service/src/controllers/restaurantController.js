const Restaurant =
  require("../models/Restaurant");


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
const getRestaurants =
  async (
    req,
    res
  ) => {

    try {

      const restaurants =
        await Restaurant.find()
          .sort({
            createdAt: -1
          });


      res.json({
        restaurants
      });

    } catch (error) {

      console.error(error);

      res.status(500).json({
        message:
          "Server error"
      });
    }
  };


// GET ONE RESTAURANT
const getRestaurantById =
  async (
    req,
    res
  ) => {

    try {

      const restaurant =
        await Restaurant.findById(
          req.params.id
        );


      if (!restaurant) {

        return res.status(404).json({
          message:
            "Restaurant not found"
        });
      }


      res.json({
        restaurant
      });

    } catch (error) {

      return res.status(400).json({
        message:
          "Invalid restaurant ID"
      });
    }
  };


module.exports = {
  createRestaurant,
  getRestaurants,
  getRestaurantById
};