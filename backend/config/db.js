import mongoose from "mongoose";
import User from "../models/User.js";
import Question from "../models/Question.js";
import TestResult from "../models/TestResult.js";
import Settings from "../models/Settings.js";

export const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/test_management_system";
    await mongoose.connect(uri);
    console.log(`MongoDB connected: ${mongoose.connection.host}`);

    // Rebuilds each model's indexes to match its current schema, dropping any
    // stale ones left over from earlier schema versions (e.g. a plain unique
    // index that predates a field being marked `sparse`). Without this, a
    // schema change like "email is now optional" doesn't take effect on an
    // existing database until something forces the old index to be replaced -
    // this does that automatically on every startup, so it can't be missed.
    await Promise.all([
      User.syncIndexes(),
      Question.syncIndexes(),
      TestResult.syncIndexes(),
      Settings.syncIndexes(),
    ]);
    console.log("MongoDB indexes synced");
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  }
};
