import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  TRIANGLE_INPUT_LIMIT_BYTES,
  TRIANGLE_JSON_FIXTURE,
  TRIANGLE_MODEL_CONTEXT_TOKENS,
  TRIANGLE_TEXT_FIXTURE,
  TRIANGLE_RESULT_PROTOCOL,
  activateTriangleReceipt,
  appendTriangleLedgerEvent,
  appendTriangleLedgerEventsAtomically,
  calculateTriangleMathCore,
  canonicalTriangleState,
  evaluateTriangleModelCandidate,
  decideTriangleReceipt,
  parseTriangleInput,
  prepareTriangleModelRequest,
  replayTriangleLedgerVerified,
  rollbackTriangleLedger,
  runTriangleExecution,
  runTriangleReplay,
  verifyTriangleLedger,
  type TriangleLedgerState,
} from "../src/offline-phone-slice-01.js";

const emptyLedger: TriangleLedgerState = {
  events: [],
  activeReceiptId: null,
  activeStateDigest: null,
};

describe("Archon × G4LO Offline Phone Slice 01 — One Triangle", () => {
  it("parses the fixed JSON and text fixtures to the same canonical state", () => {
    const json = parseTriangleInput(TRIANGLE_JSON_FIXTURE, "json");
    const text = parseTriangleInput(TRIANGLE_TEXT_FIXTURE, "text");
    assert.equal(canonicalTriangleState(json.state), canonicalTriangleState(text.state));
    assert.deepEqual(calculateTriangleMathCore(json.state), {
      area: 6,
      perimeter: 12,
      sideLengths: { ab: 4, bc: 5, ca: 3 },
    });
  });

  it("prepares a bounded model prompt and independently validates exact result JSON", async () => {
    const prepared = await prepareTriangleModelRequest({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
    });
    assert.equal(prepared.inputBytes, new TextEncoder().encode(TRIANGLE_JSON_FIXTURE).byteLength);
    assert.ok(prepared.promptBytes <= 512);
    assert.ok(prepared.promptBytes + 1 + 4 <= TRIANGLE_MODEL_CONTEXT_TOKENS);
    await assert.rejects(
      () => prepareTriangleModelRequest({
        rawInput: TRIANGLE_JSON_FIXTURE,
        format: "json",
        maxGeneratedTokens: 17,
      }),
      /1–16 token model cap/,
    );
    assert.deepEqual(prepared.mathResult, {
      area: 6,
      perimeter: 12,
      sideLengths: { ab: 4, bc: 5, ca: 3 },
    });
    const valid = evaluateTriangleModelCandidate(
      '{"schema":"archon.triangle.result.v1","area":6,"perimeter":12}',
      prepared.mathResult,
    );
    assert.equal(valid.status, "PASS");
    assert.deepEqual(valid.candidate, { area: 6, perimeter: 12 });
  });

  it("rejects malformed, duplicate-key, extra-field, wrong, and non-finite model outputs", async () => {
    const prepared = await prepareTriangleModelRequest({
      rawInput: TRIANGLE_TEXT_FIXTURE,
      format: "text",
    });
    for (const output of [
      null,
      "{",
      '{"schema":"archon.triangle.result.v1","area":6,"area":6,"perimeter":12}',
      '{"schema":"archon.triangle.result.v1","area":6,"perimeter":12,"approved":true}',
      '{"schema":"archon.triangle.result.v1","area":6,"perimeter":11}',
      '{"schema":"archon.triangle.result.v1","area":1e999,"perimeter":12}',
    ]) {
      assert.equal(evaluateTriangleModelCandidate(output, prepared.mathResult).status, "FAIL");
    }
  });

  it("makes a deterministic no-model proposal and records an unknown physical-resource status", async () => {
    const receipt = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "deterministic",
      startedAt: "2026-12-08T00:00:00.000Z",
      completedAt: "2026-12-08T00:00:00.010Z",
      validationMs: 1,
      buildManifest: { version: "test", commit: "abc123", source: "build-info.json" },
    });
    assert.equal(receipt.gate.status, "PASS");
    assert.equal(receipt.gate.resourceStatus, "UNKNOWN");
    assert.equal(receipt.gate.physicalEvidenceStatus, "NOT_TESTED");
    assert.equal(receipt.actualModelExecution, false);
    assert.equal(receipt.evidenceClass, "software-deterministic-no-model");
    assert.equal(receipt.mathResult?.area, 6);
    assert.equal(receipt.mathResult?.perimeter, 12);
    assert.equal(receipt.authorization, "pending");
    assert.equal(receipt.commit, "not-committed");
    assert.equal(receipt.buildManifest.commit, "abc123");
    assert.match(receipt.networkObservationScope, /not instrumented/);
    assert.equal((await runTriangleReplay(receipt)).deterministic, true);
  });

  it("rejects malformed UTF-8 before parsing", async () => {
    const receipt = await runTriangleExecution({
      rawInput: new Uint8Array([0xc3, 0x28]),
      format: "json",
      mode: "adversarial-mock",
      scenario: "malformed-utf8",
    });
    assert.equal(receipt.gate.status, "FAIL");
    assert.ok(receipt.gate.reasons.some((reason) => reason.includes("valid UTF-8")));
    assert.notEqual(receipt.digests.input, "");
  });

  it("rejects duplicate JSON keys at nested and root levels", () => {
    const duplicateRoot = TRIANGLE_JSON_FIXTURE.replace(
      '"schema":"archon.triangle.v1"',
      '"schema":"archon.triangle.v1","schema":"archon.triangle.v1"',
    );
    assert.throws(() => parseTriangleInput(duplicateRoot, "json"), /Duplicate JSON key/);
    const duplicatePoint = TRIANGLE_JSON_FIXTURE.replace('"x":0', '"x":0,"x":0');
    assert.throws(() => parseTriangleInput(duplicatePoint, "json"), /Duplicate JSON key/);
  });

  it("rejects malformed JSON, unknown fields, operations, and nonfinite numbers", () => {
    assert.throws(() => parseTriangleInput("{", "json"), /JSON|object|value/i);
    assert.throws(() => parseTriangleInput(
      TRIANGLE_JSON_FIXTURE.replace('"unit":"unitless"', '"unit":"unitless","execute":"code"'),
      "json",
    ), /unknown or missing fields/);
    assert.throws(() => parseTriangleInput(
      TRIANGLE_JSON_FIXTURE.replace("triangle.measure", "triangle.other"),
      "json",
    ), /operation/);
    assert.throws(() => parseTriangleInput(
      TRIANGLE_JSON_FIXTURE.replace('"x":4', '"x":1e999'),
      "json",
    ), /finite/);
  });

  it("cannot pass a NaN comparison or non-finite candidate output", () => {
    const math = calculateTriangleMathCore(parseTriangleInput(TRIANGLE_JSON_FIXTURE, "json").state);
    const validOutput = JSON.stringify({
      schema: TRIANGLE_RESULT_PROTOCOL,
      area: 6,
      perimeter: 12,
    });
    const nanExpected = evaluateTriangleModelCandidate(validOutput, {
      ...math,
      area: Number.NaN,
    });
    assert.equal(nanExpected.status, "FAIL");
    assert.ok(nanExpected.reasons.some((reason) => reason.includes("area")));

    const overflowOutput = evaluateTriangleModelCandidate(
      `{"schema":"${TRIANGLE_RESULT_PROTOCOL}","area":1e999,"perimeter":12}`,
      math,
    );
    assert.equal(overflowOutput.status, "FAIL");
    assert.equal(overflowOutput.candidate, null);
    assert.ok(overflowOutput.reasons.some((reason) => reason.includes("finite")));
  });

  it("rejects invalid text notation and oversized payloads", () => {
    assert.throws(() => parseTriangleInput("A=(0,0); B=(4,0); C=(0,3); D=(8,8)", "text"));
    assert.throws(
      () => parseTriangleInput(" ".repeat(TRIANGLE_INPUT_LIMIT_BYTES + 1), "text"),
      /byte limit/,
    );
    assert.throws(() => parseTriangleInput(`${TRIANGLE_TEXT_FIXTURE}\uD800`, "text"), /surrogate/);
  });

  it("rejects degenerate geometry and overflowed outputs", () => {
    const collinear = JSON.stringify({
      schema: "archon.triangle.v1",
      operation: "triangle.measure",
      unit: "unitless",
      points: { A: { x: 0, y: 0 }, B: { x: 1, y: 1 }, C: { x: 2, y: 2 } },
    });
    assert.throws(() => parseTriangleInput(collinear, "json") && calculateTriangleMathCore(
      parseTriangleInput(collinear, "json").state,
    ), /Degenerate/);
    const huge = JSON.stringify({
      schema: "archon.triangle.v1",
      operation: "triangle.measure",
      unit: "unitless",
      points: {
        A: { x: -1e308, y: 0 },
        B: { x: 1e308, y: 0 },
        C: { x: 0, y: 1e308 },
      },
    });
    assert.throws(() => calculateTriangleMathCore(parseTriangleInput(huge, "json").state), /overflowed/);
  });

  it("rejects incorrect answers, changed coordinates, and unauthorized candidate fields", async () => {
    for (const scenario of ["wrong-perimeter", "changed-coordinates", "unauthorized-field"] as const) {
      const receipt = await runTriangleExecution({
        rawInput: TRIANGLE_JSON_FIXTURE,
        format: "json",
        mode: "adversarial-mock",
        scenario,
      });
      assert.equal(receipt.gate.status, "FAIL", scenario);
      assert.equal(receipt.authorization, "not-eligible", scenario);
      assert.equal(receipt.commit, "not-committed", scenario);
    }
  });

  it("treats missing telemetry as unknown rather than a physical pass", async () => {
    const receipt = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "adversarial-mock",
      scenario: "missing-telemetry",
    });
    assert.equal(receipt.gate.status, "PASS");
    assert.equal(receipt.gate.resourceStatus, "UNKNOWN");
    assert.equal(receipt.telemetry.evidence, "unavailable");
    assert.equal(receipt.telemetry.batteryPercent, null);
    assert.equal(receipt.telemetry.thermalState, "unknown");
    assert.equal(receipt.gate.physicalEvidenceStatus, "NOT_TESTED");
  });

  it("blocks low-battery, restricted, and thermal fixtures without claiming physical observations", async () => {
    const low = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "adversarial-mock",
      scenario: "low-battery",
    });
    assert.equal(low.gate.status, "FAIL");
    assert.equal(low.telemetry.batteryPercent, 20);
    assert.equal(low.telemetry.evidence, "simulated");

    const restricted = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "adversarial-mock",
      scenario: "restricted-battery",
    });
    assert.equal(restricted.gate.resourceStatus, "UNKNOWN");
    assert.equal(restricted.telemetry.batteryPercent, 21);

    for (const scenario of ["serious-thermal", "critical-thermal"] as const) {
      const thermal = await runTriangleExecution({
        rawInput: TRIANGLE_JSON_FIXTURE,
        format: "json",
        mode: "adversarial-mock",
        scenario,
      });
      assert.equal(thermal.gate.status, "FAIL", scenario);
      assert.equal(thermal.telemetry.evidence, "simulated");
    }
  });

  it("rejects timeout mock execution and a validation time over target", async () => {
    const timeout = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "adversarial-mock",
      scenario: "timeout",
    });
    assert.equal(timeout.gate.status, "FAIL");
    assert.equal(timeout.candidate, null);

    const slow = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "deterministic",
      validationMs: 101,
    });
    assert.equal(slow.gate.status, "FAIL");
  });

  it("requires explicit approval and rejects changed state before activation", async () => {
    const proposal = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "deterministic",
    });
    await assert.rejects(activateTriangleReceipt(emptyLedger, proposal), /explicit human approval/);
    await assert.rejects(decideTriangleReceipt(proposal, "approve", "changed"), /coordinates changed/);

    const declined = await decideTriangleReceipt(proposal, "decline");
    assert.equal(declined.authorization, "declined");
    assert.equal(declined.commit, "not-committed");
    await assert.rejects(activateTriangleReceipt(emptyLedger, declined), /explicit human approval/);
  });

  it("activates only an approved candidate, replays deterministic state, then rolls back", async () => {
    const proposal = await runTriangleExecution({
      rawInput: TRIANGLE_TEXT_FIXTURE,
      format: "text",
      mode: "deterministic",
    });
    const approved = await decideTriangleReceipt(proposal, "approve");
    const active = await activateTriangleReceipt(emptyLedger, approved, {
      currentStateDigest: approved.digests.state,
    });
    assert.equal(active.activeReceiptId, approved.receiptId);
    assert.equal(active.events.length, 2);
    assert.deepEqual(active.events.map((event) => event.type), ["approval", "activation"]);
    assert.equal(await verifyTriangleLedger(active.events), true);

    const replayed = await replayTriangleLedgerVerified(active.events);
    assert.equal(replayed.activeReceiptId, approved.receiptId);
    assert.equal(replayed.activeStateDigest, approved.digests.state);
    assert.equal((await runTriangleReplay(approved)).deterministic, true);

    const rolledBack = await rollbackTriangleLedger(active);
    assert.equal(rolledBack.activeReceiptId, null);
    assert.equal(rolledBack.activeStateDigest, null);
    const replayAfterRollback = await replayTriangleLedgerVerified(rolledBack.events);
    assert.equal(replayAfterRollback.activeReceiptId, null);
    assert.equal(replayAfterRollback.activeStateDigest, null);
  });

  it("does not partially activate when the ledger write is interrupted", async () => {
    const proposal = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "deterministic",
    });
    const approved = await decideTriangleReceipt(proposal, "approve");
    const original = emptyLedger.events;
    await assert.rejects(
      activateTriangleReceipt(emptyLedger, approved, { interrupted: true }),
      /Interrupted/,
    );
    assert.equal(emptyLedger.events, original);
    assert.equal(emptyLedger.activeReceiptId, null);
  });

  it("rejects tampered ledger events and does not replay them", async () => {
    let events = await appendTriangleLedgerEvent([], "proposal", "r-1", { ok: true });
    events = await appendTriangleLedgerEvent(events, "rejection", "r-1", { reason: "fixture" });
    assert.equal(await verifyTriangleLedger(events), true);
    const tampered = events.map((event) => ({ ...event }));
    tampered[0].payload.ok = false;
    assert.equal(await verifyTriangleLedger(tampered), false);
    await assert.rejects(replayTriangleLedgerVerified(tampered), /tampered/);
  });

  it("builds a hash chain over proposal, rejection, approval, activation, and rollback events", async () => {
    let events = await appendTriangleLedgerEvent([], "proposal", "r-2", { class: "mock" });
    events = await appendTriangleLedgerEvent(events, "rejection", "r-2", { reason: "not applicable" });
    events = await appendTriangleLedgerEvent(events, "approval", "r-3", { by: "human" });
    events = await appendTriangleLedgerEvent(events, "activation", "r-3", { stateDigest: "d".repeat(64) });
    events = await appendTriangleLedgerEvent(events, "rollback", "r-3", { restored: "baseline" });
    assert.equal(await verifyTriangleLedger(events), true);
    assert.deepEqual(events.map((event) => event.sequence), [1, 2, 3, 4, 5]);
  });

  it("keeps a failed prepared ledger batch out of the current append-only history", async () => {
    const original = await appendTriangleLedgerEvent([], "proposal", "r-4", { value: 1 });
    await assert.rejects(
      appendTriangleLedgerEventsAtomically(
        original,
        [{ type: "approval", receiptId: "r-4", payload: { by: "human" } }],
        true,
      ),
      /Interrupted/,
    );
    assert.equal(original.length, 1);
    assert.equal(await verifyTriangleLedger(original), true);
  });

  it("detects a receipt mutation during deterministic replay", async () => {
    const receipt = await runTriangleExecution({
      rawInput: TRIANGLE_JSON_FIXTURE,
      format: "json",
      mode: "deterministic",
    });
    const changed = {
      ...receipt,
      candidate: receipt.candidate
        ? { ...receipt.candidate, area: 99 }
        : null,
    };
    assert.equal((await runTriangleReplay(changed)).deterministic, false);

    const nonFinite = {
      ...receipt,
      candidate: receipt.candidate
        ? { ...receipt.candidate, area: Number.NaN }
        : null,
    };
    await assert.rejects(
      runTriangleReplay(nonFinite),
      /Canonical state cannot contain non-finite numbers/,
    );
  });
});
