import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import app from "../src/app";

describe("Archon public release status", () => {
  let server: ReturnType<typeof app.listen>;
  let baseUrl: string;

  before(() => {
    server = app.listen(0);
    const address = server.address();
    assert(address && typeof address !== "string");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("keeps testing, human review, and approval as release gates", async () => {
    const response = await fetch(`${baseUrl}/api/archon/status`);
    assert.equal(response.status, 200);

    const status = (await response.json()) as {
      availability: string;
      publicUseApproved: boolean;
      blockers: string[];
    };
    assert.equal(status.availability, "unavailable");
    assert.equal(status.publicUseApproved, false);
    assert(
      status.blockers.some((blocker) => blocker.includes("Human review")),
      "human review must remain a visible blocker",
    );
  });

  it("does not expose a public inference endpoint", async () => {
    const response = await fetch(`${baseUrl}/api/archon/inference`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "must not be accepted" }),
    });
    assert.equal(response.status, 404);
  });
});
