import { Router } from "express";
import * as controller from "../controllers/authController.js";
import { requireUser } from "../middleware/auth.js";
import { authLimit } from "../middleware/authLimit.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();

const signupLimit = authLimit("signup");
const loginLimit = authLimit("login");
const emailSchema = schema.login.pick({ email: true });

router.post(
  "/register/code",
  signupLimit,
  validate("body", emailSchema),
  controller.startRegistration,
);

router.post(
  "/register",
  signupLimit,
  validate("body", schema.registration),
  controller.register,
);

router.post(
  "/login",
  loginLimit,
  validate("body", schema.login),
  controller.login,
);

router.post("/logout", controller.logout);

router.get("/me", requireUser, controller.me);

export default router;