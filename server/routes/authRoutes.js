import { Router } from "express";
import { authLimit } from "../middleware/authLimit.js";
import * as controller from "../controllers/authController.js";
import { requireUser } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();
const signupLimit = authLimit("signup");
router.post(
  "/register/code",
  signupLimit,
  validate("body", schema.login.pick({ email: true })),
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
  authLimit("login"),
  validate("body", schema.login),
  controller.login,
);
router.post("/logout", controller.logout);
router.get("/me", requireUser, controller.me);

export default router;
