import { Router } from "express";
import { analytics } from "../controllers/analyticsController.js";
import { validate } from "../middleware/validate.js";
import { timeZoneQuery } from "../validators/schemas.js";

const router = Router();
router.get("/", validate("query", timeZoneQuery), analytics);
export default router;
