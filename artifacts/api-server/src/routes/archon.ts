import { GetArchonPublicStatusResponse } from "@workspace/api-zod";
import { Router, type IRouter } from "express";

const router: IRouter = Router();

const publicStatus = {
  availability: "unavailable",
  publicUseApproved: false,
  releaseVersion: "0.1.0-alpha.1",
  codename: "Halloween",
  releaseStatus: "planned-release-candidate",
  firstTarget: "iPhone 14 Plus",
  modelDirection: "Direct UTF-8 byte language model",
  checkpoint: null,
  experimentalCheckpoint: {
    version: "utf8-byte-cpu-pilot-v2",
    status: "experimental-not-approved",
    sha256: "ea58f764cce87fa11f4d6f2bfe2e2118b61a1b5907170641c4859422ab5b586a",
  },
  textFormat: {
    codecId: "archon-utf8-bytes-v1",
    status: "used-by-experimental-pilot-not-release-approved",
    description:
      "Strict UTF-8 bytes are bound to the experimental CPU pilot, not an approved release checkpoint.",
  },
  blockers: [
    "No checkpoint has been selected for the 0.1.0-alpha.1 public release.",
    "The CPU pilot records its observed Python/PyTorch versions and codec; no target-device runtime is pinned or validated.",
    "Quality, safety, and device evaluations are not complete for a release model.",
    "Human review of release testing and evaluation evidence is pending.",
    "Public use has not been approved.",
  ],
} as const;

router.get("/archon/status", (_req, res): void => {
  res.setHeader("Cache-Control", "no-store");
  res.json(GetArchonPublicStatusResponse.parse(publicStatus));
});

export default router;
