import { Router } from "express";
import * as controller from "../controllers/applicationController.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();

const validateId = validate("params", schema.idParams);
const validateApplication = validate("body", schema.application);

router.get("/", validate("query", schema.listQuery), controller.list);
router.get("/stats", controller.stats);

router.post("/", validateApplication, controller.create);

router.get("/:id", validateId, controller.get);
router.put("/:id", validateId, validateApplication, controller.update);
router.delete("/:id", validateId, controller.remove);

export default router;