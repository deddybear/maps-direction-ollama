const express = require("express");
const router = express.Router();

const mapsController = require("../controllers/maps.controller");

router.post("/directions", mapsController.getDirections);

module.exports = router;