// Run once: node seedAdmin.js
// Creates a default admin account (change the password immediately after first login).
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import mongoose from "mongoose";

dotenv.config();

const run = async () => {
  await connectDB();

  const existing = await User.findOne({ email: "admin@testsystem.com" });
  if (existing) {
    console.log("Admin already exists.");
    process.exit(0);
  }

  await User.create({
    name: "System Admin",
    email: "admin@testsystem.com",
    mobile: "9999999999",
    password: "Admin@1234",
    school: "HQ",
    state: "NA",
    district: "NA",
    role: "admin",
  });

  console.log("Admin created: admin@testsystem.com / Admin@1234");
  process.exit(0);
};

run();
