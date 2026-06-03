require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mapsRoute = require("./routes/maps.route");

const app = express();

const PORT = process.env.PORT || 3000;

app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"],
}));

app.use(express.json());

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
}));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Google Maps AI Direction Backend is running",
  });
});

app.use("/api/maps", mapsRoute);

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});