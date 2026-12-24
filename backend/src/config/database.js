import mongoose from "mongoose";

let connectionPromise = null;

const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    throw new Error("MONGODB_URI environment variable is not defined");
  }

  if (mongoose.connection.readyState === 1) return mongoose;

  // Shared between concurrent serverless requests so only one connection opens.
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoURI, {
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 10000,
      })
      .finally(() => {
        connectionPromise = null;
      });
  }

  return connectionPromise;
};

export const isDatabaseReady = async () => {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
};

export const disconnectDB = () => mongoose.disconnect();

export default connectDB;
