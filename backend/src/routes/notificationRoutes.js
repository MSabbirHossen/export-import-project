import express from "express";
import verifyAuth from "../middlewares/auth.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { validateIdParam } from "../middlewares/validateImport.js";
import {
  deleteNotification,
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead,
} from "../controllers/notificationController.js";

const router = express.Router();
const validId = validateIdParam("notificationId");

router.use(verifyAuth);

router.get("/", asyncHandler(getNotifications));
router.get("/unread-count", asyncHandler(getUnreadCount));
router.put("/read-all", asyncHandler(markAllAsRead));
router.put("/:notificationId/read", validId, asyncHandler(markAsRead));
router.delete("/:notificationId", validId, asyncHandler(deleteNotification));

export default router;
