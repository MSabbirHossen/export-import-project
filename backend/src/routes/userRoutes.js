import express from "express";
import verifyAuth from "../middlewares/auth.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { validateSaveUserProfile } from "../middlewares/validateUser.js";
import User from "../models/User.js";
import { sendError, sendSuccess } from "../utils/response.js";

const publicProfile = (user, profile) => ({
  uid: user.uid,
  email: user.email,
  emailVerified: user.emailVerified,
  isAdmin: user.isAdmin,
  hasProfile: Boolean(profile),
  displayName: profile?.displayName || user.displayName,
  photoURL: profile?.photoURL || user.photoURL,
  role: profile?.role || "importer",
  phone: profile?.phone || "",
  address: {
    country: profile?.address?.country || "",
    city: profile?.address?.city || "",
    details: profile?.address?.details || "",
  },
});

const createUserRoutes = (writeLimiter) => {
  const router = express.Router();
  router.use(verifyAuth);

  const getProfile = (req, res) =>
    sendSuccess(res, "Profile retrieved", publicProfile(req.user, req.user.profile));

  router.get("/profile", getProfile);
  router.get("/db-profile", getProfile);

  router.post(
    "/save-profile",
    writeLimiter,
    validateSaveUserProfile,
    asyncHandler(async (req, res) => {
      if (!req.user.email) {
        return sendError(res, "Your account needs an email address", 400);
      }

      const defaults = {
        displayName: req.user.displayName,
        photoURL: req.user.photoURL,
        role: "importer",
      };
      for (const field of Object.keys(req.validatedData)) delete defaults[field];

      const profile = await User.findOneAndUpdate(
        { uid: req.user.uid },
        {
          $set: { ...req.validatedData, email: req.user.email },
          $setOnInsert: defaults,
        },
        { returnDocument: "after", upsert: true, runValidators: true },
      ).lean();

      sendSuccess(res, "Profile saved", publicProfile(req.user, profile));
    }),
  );
  return router;
};

export default createUserRoutes;
