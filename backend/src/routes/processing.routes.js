import { Router } from "express";
import {
  createJob,
  deleteJob,
  deleteJobs,
  getJob,
  listJobs,
} from "../controllers/processing.controller.js";
import { convertLimit } from "../middleware/rateLimit.js";

const router = Router();

router.post("/", convertLimit, createJob);
router.get("/", listJobs);
router.post("/delete", deleteJobs);
router.get("/:id", getJob);
router.delete("/:id", deleteJob);

export default router;
