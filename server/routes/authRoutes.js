import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as controller from "../controllers/authController.js";
import { requireUser } from "../middleware/auth.js";
import { fail } from "../middleware/errors.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: () =>
    fail(429, "Too many authentication attempts. Try again later."),
});
router.post(
  "/register",
  authLimit,
  validate("body", schema.registration),
  controller.register,
);
router.post(
  "/login",
  authLimit,
  validate("body", schema.login),
  controller.login,
);
router.post("/logout", controller.logout);
router.get("/me", requireUser, controller.me);

export default router;
