import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync, spawnSync} from "node:child_process";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {checkGrounding} from "./checker.js";
import {examples} from "./examples.js";

const expected = {
  Supported: ["supported", "supported"],
  Unsupported: ["unsupported"],
  Mixed: ["supported", "unsupported"],
  Contradiction: ["contradicted", "contradicted"],
  "Off topic": ["unsupported"],
};

for (const example of examples) {
  test(example.name + " example", () => {
    const {claims, requirements} = checkGrounding(example.reference, example.answer, example.required);
    assert.deepEqual(claims.map(c => c.verdict), expected[example.name]);
    for (const {verdict, evidence} of claims) {
      assert.equal(evidence.length > 0, verdict !== "unsupported");
      for (const quote of evidence) assert.ok(example.reference.includes(quote));
    }
    if (example.name === "Mixed") {
      assert.deepEqual(claims.map(c => c.claim), [
        "Members may renew a loan online", "Members may collect tools on Sundays",
      ]);
      assert.deepEqual(requirements, [{fact: example.required[0], status: "missing"}]);
    }
  });
}

test("high word overlap cannot erase a condition, swap roles or strengthen a promise", () => {
  for (const [reference, answer] of [
    ["Returns are free if the seal is intact.", "Returns are free."],
    ["Members must notify staff.", "Staff must notify members."],
    ["Shipping can take 3 days.", "Shipping will take 3 days."],
    ["Pickup is free. Delivery is available.", "Delivery is free."],
    ["A credit is up to $20.", "A credit is $20."],
  ]) assert.equal(checkGrounding(reference, answer).claims[0].verdict, "unsupported");
});

test("coordination keeps shared conditions and noun phrases together", () => {
  for (const reference of [
    "Delivery is free and pickup is free if a member books ahead.",
    "Members can borrow and return tools.",
    "The kit includes a drill and a charger.",
  ]) {
    assert.equal(checkGrounding(reference, reference).claims.length, 1);
    assert.equal(checkGrounding(reference, "Delivery is free.").claims[0].verdict, "unsupported");
  }
  const {claims} = checkGrounding("Pickup is free and packing is optional.", "Packing is optional.");
  assert.deepEqual(claims[0].evidence, ["Pickup is free and packing is optional."]);
});

test("negation, decimal fees and conflicting policy statements", () => {
  assert.equal(checkGrounding("Day passes aren't transferable.", "Day passes are transferable.").claims[0].verdict, "contradicted");
  assert.equal(checkGrounding("The deposit is $2.50.", "The deposit is $2.75.").claims[0].verdict, "contradicted");
  const {claims} = checkGrounding("Pickup is free. Pickup is not free.", "Pickup is free.");
  assert.equal(claims[0].verdict, "unsupported");
  assert.deepEqual(claims[0].evidence, ["Pickup is free.", "Pickup is not free."]);
});

test("required facts distinguish covered, omitted and absent from the policy", () => {
  const result = checkGrounding("Pickup is free. ID is required.", "What about ID? Pickup is free.",
    ["There is no charge for pickup.", "ID is required.", "Shipping is free."]);
  assert.deepEqual(result.requirements.map(r => r.status), ["covered", "missing", "unverified"]);
  assert.equal(result.claims.length, 1);
});

test("blank inputs fail clearly and numbered policy lines retain their meaning", () => {
  assert.throws(() => checkGrounding(" ", "Pickup is free."), /Reference/);
  assert.throws(() => checkGrounding("Pickup is free.", ""), /Answer/);
  assert.throws(() => checkGrounding("Pickup is free.", "Pickup is free.", [" "]), /Required fact/);
  assert.throws(() => checkGrounding("Pickup is free.", "Pickup is free.", "pickup"), /array/);
  const report = checkGrounding("1. Pickup is free.\n2. Staff collect returns.", "1. Pickup is free.");
  assert.deepEqual(report.claims.map(c => c.verdict), ["supported"]);
});

test("file CLI emits parseable JSON and rejects incomplete arguments", () => {
  const cli = fileURLToPath(new URL("./cli.js", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "grounding-test-"));
  try {
    const reference = join(dir, "policy.txt"), answer = join(dir, "reply.txt"), required = join(dir, "facts.txt");
    writeFileSync(reference, "Locker pickup is free.");
    writeFileSync(answer, "There is no charge for locker pickup.");
    writeFileSync(required, "Locker pickup is free.\n");
    const output = execFileSync(process.execPath, [cli, "--reference", reference, "--answer", answer, "--required", required], {encoding: "utf8"});
    const report = JSON.parse(output);
    assert.equal(report.claims[0].verdict, "supported");
    assert.equal(report.requirements[0].status, "covered");
    assert.equal(spawnSync(process.execPath, [cli, "--answer", answer]).status, 1);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
