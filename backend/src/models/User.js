import mongoose from "mongoose";
import { VALID_ROLES } from "../utils/roles.js";

const userSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true }, // Firebase UID
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email address"],
    },
    displayName: { type: String, trim: true, default: "User" },
    photoURL: { type: String, default: null },
    role: { type: String, enum: VALID_ROLES, default: "importer" },
    phone: { type: String, trim: true, default: "" },
    address: {
      country: { type: String, default: "" },
      city: { type: String, default: "" },
      details: { type: String, default: "" },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
