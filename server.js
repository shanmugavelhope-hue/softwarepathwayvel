const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bodyParser = require("body-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

const JWT_SECRET = "farm_market_secret";

// MongoDB Connection
mongoose.connect("mongodb://localhost:27017/farm_market", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Farmer Schema
const farmerSchema = new mongoose.Schema({
  name: String,
  mobileNumber: { type: String, unique: true },
  address: String,
  password: String,
  createdAt: { type: Date, default: Date.now },
});

const Farmer = mongoose.model("Farmer", farmerSchema);

// Produce Booking Schema
const bookingSchema = new mongoose.Schema({
  farmerId: { type: mongoose.Schema.Types.ObjectId, ref: "Farmer" },
  produceType: String,
  quantity: Number,
  preferredDate: Date,
  status: { type: String, default: "pending" },
  assignedDate: Date,
  createdAt: { type: Date, default: Date.now },
});

const Booking = mongoose.model("Booking", bookingSchema);

// Middleware: Authenticate Farmer
function verifyToken(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(403).json({ message: "No token provided." });
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: "Unauthorized." });
    req.farmerId = decoded.id;
    next();
  });
}

// ---------------------------------------------
// FARMER ROUTES
// ---------------------------------------------

// Register Farmer
app.post("/farmers/register", async (req, res) => {
  const { name, mobileNumber, address, password } = req.body;
  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const farmer = await Farmer.create({
      name,
      mobileNumber,
      address,
      password: hashedPassword,
    });
    res.json({ message: "Farmer registered successfully", farmer });
  } catch (err) {
    res.status(400).json({ error: "Mobile number already exists." });
  }
});

// Farmer Login
app.post("/farmers/login", async (req, res) => {
  const { mobileNumber, password } = req.body;
  const farmer = await Farmer.findOne({ mobileNumber });
  if (!farmer) return res.status(401).json({ error: "Invalid credentials" });

  const isMatch = await bcrypt.compare(password, farmer.password);
  if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign({ id: farmer._id }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ message: "Login successful", token });
});

// Book Produce
app.post("/produce/book", verifyToken, async (req, res) => {
  const { produceType, quantity, preferredDate } = req.body;

  const booking = await Booking.create({
    farmerId: req.farmerId,
    produceType,
    quantity,
    preferredDate,
  });

  res.json({ message: "Booking submitted", booking });
});

// Get Farmer’s Bookings
app.get("/produce/mybookings", verifyToken, async (req, res) => {
  const bookings = await Booking.find({ farmerId: req.farmerId }).sort({
    createdAt: -1,
  });
  res.json(bookings);
});

// ---------------------------------------------
// ADMIN ROUTES
// ---------------------------------------------

const ADMIN_PASSWORD = "admin123"; // Replace with env var or secure store

// Admin Login (returns simple token)
app.post("/admin/login", (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    const token = jwt.sign({ role: "admin" }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ message: "Admin login successful", token });
  } else {
    res.status(401).json({ error: "Invalid admin credentials" });
  }
});

// Middleware: Admin Auth
function verifyAdmin(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(403).json({ message: "No token provided." });
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err || decoded.role !== "admin")
      return res.status(401).json({ message: "Unauthorized admin." });
    next();
  });
}

// View All Bookings (Optional filters)
app.get("/produce/all", verifyAdmin, async (req, res) => {
  const { status, date } = req.query;
  const query = {};

  if (status) query.status = status;
  if (date) {
    const start = new Date(date);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    query.preferredDate = { $gte: start, $lte: end };
  }

  const bookings = await Booking.find(query)
    .populate("farmerId", "name mobileNumber")
    .sort({ createdAt: -1 });
  res.json(bookings);
});

// Approve Booking
app.put("/produce/:id/approve", verifyAdmin, async (req, res) => {
  const { assignedDate } = req.body;

  const booking = await Booking.findByIdAndUpdate(
    req.params.id,
    { status: "approved", assignedDate },
    { new: true }
  );

  res.json({ message: "Booking approved", booking });
});

// Reject Booking
app.put("/produce/:id/reject", verifyAdmin, async (req, res) => {
  const booking = await Booking.findByIdAndUpdate(
    req.params.id,
    { status: "rejected" },
    { new: true }
  );

  res.json({ message: "Booking rejected", booking });
});

// ---------------------------------------------
// Start Server
// ---------------------------------------------

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
