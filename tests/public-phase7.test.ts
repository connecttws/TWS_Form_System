import assert from "node:assert/strict";
import test from "node:test";
import { validateAndNormalizeSubmission, type SubmittableBlock } from "../src/lib/submission-engine";

const sampleBlocks: SubmittableBlock[] = [
  {
    id: "b-heading",
    type: "HEADING",
    label: "Business Audit",
    required: false,
    optionsJson: [],
    validationJson: {},
  },
  {
    id: "b-name",
    type: "SHORT_TEXT",
    label: "Company Name",
    required: true,
    optionsJson: [],
    validationJson: { minLength: 2 },
  },
  {
    id: "b-email",
    type: "EMAIL",
    label: "Work Email",
    required: true,
    optionsJson: [],
    validationJson: {},
  },
  {
    id: "b-break",
    type: "PAGE_BREAK",
    label: "Step 2",
    required: false,
    optionsJson: [],
    validationJson: {},
  },
  {
    id: "b-audit",
    type: "MULTIPLE_CHOICE",
    label: "Lead Funnel Predictability",
    required: true,
    optionsJson: [
      { id: "o1", label: "Ad-hoc", value: "adhoc", score: 1 },
      { id: "o2", label: "Systemized", value: "systemized", score: 5 },
    ],
    validationJson: {},
  },
  {
    id: "b-services",
    type: "CHECKBOXES",
    label: "Services",
    required: false,
    optionsJson: [
      { id: "s1", label: "SEO", value: "seo" },
      { id: "s2", label: "Ads", value: "ads" },
    ],
    validationJson: {},
  },
  {
    id: "b-rating",
    type: "RATING",
    label: "Satisfaction",
    required: false,
    optionsJson: [],
    validationJson: { min: 1, max: 5 },
  },
  {
    id: "b-file",
    type: "FILE_UPLOAD",
    label: "Resume",
    required: false,
    optionsJson: [],
    validationJson: {},
  },
];

test("validateAndNormalizeSubmission validates required fields, email, scores, checkboxes, and uploads", () => {
  const valid = validateAndNormalizeSubmission(sampleBlocks, {
    "b-name": "Acme Retail",
    "b-email": "Founder@Acme.COM",
    "b-audit": "systemized",
    "b-services": ["seo", "ads"],
    "b-rating": 4,
    "b-file": { url: "/uploads/forms/f1/cv.pdf", name: "cv.pdf" },
  });

  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.respondentEmail, "founder@acme.com");
    assert.equal(valid.totalScore, 9); // 5 (systemized) + 4 (rating)
    assert.equal(valid.answers.length, 6); // ignores HEADING & PAGE_BREAK
    assert.equal(valid.answers.find((a) => a.blockId === "b-services")?.valueText, "SEO, Ads");
    assert.equal(
      valid.answers.find((a) => a.blockId === "b-file")?.fileUrl,
      "/uploads/forms/f1/cv.pdf"
    );
  }
});

test("validateAndNormalizeSubmission rejects invalid email, missing required fields, and out-of-range ratings", () => {
  const invalid = validateAndNormalizeSubmission(sampleBlocks, {
    "b-name": "A",
    "b-email": "not-an-email",
    "b-rating": 10,
  });

  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.ok(invalid.fieldErrors["b-name"]);
    assert.ok(invalid.fieldErrors["b-email"]);
    assert.ok(invalid.fieldErrors["b-audit"]);
    assert.ok(invalid.fieldErrors["b-rating"]);
  }
});

