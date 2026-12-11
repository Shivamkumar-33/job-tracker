import { Router } from "express";
import * as controller from "../controllers/applicationController.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();
const id = validate("params", schema.idParams);
router.get("/", validate("query", schema.listQuery), controller.list);
router.get("/stats", validate("query", schema.timeZoneQuery), controller.stats);
router.post("/", validate("body", schema.application), controller.create);
router.get("/:id/history", id, controller.history);
router.get("/:id", id, controller.get);
router.put(
  "/:id",
  id,
  validate("body", schema.applicationUpdate),
  controller.update,
);
router.delete("/:id", id, controller.remove);

export default router;
