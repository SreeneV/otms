import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
  });

// @route POST /api/auth/signup
router.post("/signup", async (req, res) => {
  try {
    const { name, email, mobile, password, school, state, district } = req.body;

    if (!name || !email || !mobile || !password || !school || !state || !district) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const existing = await User.findOne({ $or: [{ email: email.toLowerCase() }, { mobile }] });
    if (existing) {
      return res.status(409).json({ message: "Email or mobile already registered" });
    }

    const user = await User.create({ name, email, mobile, password, school, state, district });
    const token = signToken(user);

    res.status(201).json({ token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: "Signup failed", error: err.message });
  }
});

// @route POST /api/auth/signin  (accepts mobile OR email)
router.post("/signin", async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ message: "Identifier and password are required" });
    }

    const user = await User.findOne({
      $or: [{ email: identifier.toLowerCase() }, { mobile: identifier }],
    });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const match = await user.comparePassword(password);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });

    if (!user.isActive) {
      return res.status(403).json({ message: "Your account has been deactivated by the admin" });
    }

    user.lastLoginAt = new Date();
    user.isOnline = true;
    await user.save();

    const token = signToken(user);
    res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: "Signin failed", error: err.message });
  }
});

// @route POST /api/auth/roll-signin
// body: { rollNumber, method: "dob" | "code", credential }
//   - method "dob": credential is a "YYYY-MM-DD" string (e.g. from <input type="date">)
//   - method "code": credential is the 4-digit numeric password (set by the admin,
//     either generated from the dashboard or supplied directly in the bulk upload file)
// A student can use whichever of these the admin has actually set up for them -
// there's no rigid single "login method" lock on the account.
router.post("/roll-signin", async (req, res) => {
  try {
    const { rollNumber, method, credential } = req.body;

    if (!rollNumber || !method || !credential) {
      return res.status(400).json({ message: "Roll number, method, and credential are required" });
    }
    if (!["dob", "code"].includes(method)) {
      return res.status(400).json({ message: "method must be 'dob' or 'code'" });
    }

    const user = await User.findOne({ rollNumber: String(rollNumber).trim() });
    if (!user) return res.status(401).json({ message: "Invalid roll number or credential" });

    const match =
      method === "dob"
        ? user.compareDateOfBirth(credential)
        : user.compareGeneratedPassword(credential);

    if (!match) return res.status(401).json({ message: "Invalid roll number or credential" });

    if (!user.isActive) {
      return res.status(403).json({ message: "Your account has been deactivated by the admin" });
    }

    user.lastLoginAt = new Date();
    user.isOnline = true;
    await user.save();

    const token = signToken(user);
    res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: "Signin failed", error: err.message });
  }
});

// @route POST /api/auth/logout
router.post("/logout", protect, async (req, res) => {
  try {
    req.user.lastLogoutAt = new Date();
    req.user.isOnline = false;
    await req.user.save();
    res.json({ message: "Logged out" });
  } catch (err) {
    res.status(500).json({ message: "Logout failed", error: err.message });
  }
});

// @route GET /api/auth/me
router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user.toSafeObject() });
});

export default router;
