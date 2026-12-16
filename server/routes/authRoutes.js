import { Router } from "express";
import * as controller from "../controllers/authController.js";
import { requireUser } from "../middleware/auth.js";
import { authLimit } from "../middleware/authLimit.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();

const signupLimit = authLimit("signup");
const loginLimit = authLimit("login");
router.post(
  "/register",
  signupLimit,
  validate("body", schema.REGISTRATION_SCHEMA),
  controller.register,
);

router.post(
  "/login",
  loginLimit,
  validate("body", schema.CREDENTIALS_SCHEMA),
  controller.login,
);

router.post("/session", authLimit("refresh", 240), controller.restore);
router.post("/logout", controller.logout);

router.get("/me", requireUser, controller.me);

export default router;