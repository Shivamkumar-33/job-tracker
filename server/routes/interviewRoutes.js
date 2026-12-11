import { Router } from "express";
import * as controller from "../controllers/interviewController.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();
const id = validate("params", schema.idParams);
router.get("/", controller.list);
router.post("/", validate("body", schema.newInterview), controller.create);
router.put("/:id", id, validate("body", schema.interview), controller.update);
router.delete("/:id", id, controller.remove);

export default router;
