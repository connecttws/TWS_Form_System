import assert from "node:assert/strict";
import test from "node:test";
import { buildSubmissionsCsv, escapeCsvCell } from "../src/lib/csv-export";

test("escapeCsvCell handles commas, quotes, newlines, and formula injection safely", () => {
  assert.equal(escapeCsvCell(null), "");
  assert.equal(escapeCsvCell("Simple"), "Simple");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  assert.equal(escapeCsvCell("Line 1\nLine 2"), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell("=CMD('calc')"), "'=CMD('calc')");
  assert.equal(escapeCsvCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell("-1+1"), "'-1+1");
  assert.equal(escapeCsvCell("@hack"), "'@hack");
});

test("buildSubmissionsCsv outputs UTF-8 BOM and CRLF delimited rows", () => {
  const csv = buildSubmissionsCsv({
    headers: ["Name", "Email", "Notes"],
    rows: [
      ["Priya, Sharma", "priya@acme.com", "Interested in Pro plan"],
      ["=malicious", "bad@example.com", null],
    ],
  });

  assert.ok(csv.startsWith("\uFEFF"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], "Name,Email,Notes");
  assert.equal(lines[1], '"Priya, Sharma",priya@acme.com,Interested in Pro plan');
  assert.equal(lines[2], "'=malicious,bad@example.com,");
});
