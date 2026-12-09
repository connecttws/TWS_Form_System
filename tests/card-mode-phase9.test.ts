import assert from "node:assert/strict";
import test from "node:test";
import { builderSettingsSchema } from "../src/lib/builder-validators";
import { cloneFromTemplateSchema } from "../src/lib/customer-validators";
import { buildClonedFormPayload } from "../src/lib/form-cloning";
import {
  buildSegmentedStates,
  isBlockAnswerFilled,
  isInputQuestionBlock,
  isInstantAdvanceBlock,
} from "../src/lib/card-flow";
import type { FormBlockType } from "../src/types/forms";

test("isInputQuestionBlock distinguishes input questions from layout/content blocks", () => {
  const nonInputTypes: FormBlockType[] = [
    "HEADING",
    "PARAGRAPH",
    "MEDIA",
    "DIVIDER",
    "PAGE_BREAK",
  ];
  const inputTypes: FormBlockType[] = [
    "SHORT_TEXT",
    "LONG_TEXT",
    "EMAIL",
    "PHONE",
    "MULTIPLE_CHOICE",
    "CHECKBOXES",
    "DROPDOWN",
    "DATE_TIME",
    "RATING",
    "SCALE",
    "FILE_UPLOAD",
  ];

  for (const type of nonInputTypes) {
    assert.equal(isInputQuestionBlock(type), false, `Expected ${type} to be non-input`);
  }
  for (const type of inputTypes) {
    assert.equal(isInputQuestionBlock(type), true, `Expected ${type} to be an input block`);
  }
});

test("isInstantAdvanceBlock only flags single-tap selection blocks", () => {
  assert.equal(isInstantAdvanceBlock("MULTIPLE_CHOICE"), true);
  assert.equal(isInstantAdvanceBlock("DROPDOWN"), true);
  assert.equal(isInstantAdvanceBlock("RATING"), true);
  assert.equal(isInstantAdvanceBlock("SCALE"), true);

  assert.equal(isInstantAdvanceBlock("SHORT_TEXT"), false);
  assert.equal(isInstantAdvanceBlock("EMAIL"), false);
  assert.equal(isInstantAdvanceBlock("CHECKBOXES"), false);
  assert.equal(isInstantAdvanceBlock("FILE_UPLOAD"), false);
  assert.equal(isInstantAdvanceBlock("HEADING"), false);
});

test("isBlockAnswerFilled checks answers accurately across field types", () => {
  assert.equal(isBlockAnswerFilled("SHORT_TEXT", "Alice"), true);
  assert.equal(isBlockAnswerFilled("SHORT_TEXT", "   "), false);
  assert.equal(isBlockAnswerFilled("EMAIL", null), false);
  assert.equal(isBlockAnswerFilled("RATING", 5), true);

  assert.equal(isBlockAnswerFilled("CHECKBOXES", []), false);
  assert.equal(isBlockAnswerFilled("CHECKBOXES", ["Option A"]), true);

  assert.equal(isBlockAnswerFilled("FILE_UPLOAD", ""), false);
  assert.equal(isBlockAnswerFilled("FILE_UPLOAD", "https://cdn.example.com/a.pdf"), true);
  assert.equal(isBlockAnswerFilled("FILE_UPLOAD", { url: "https://cdn.example.com/a.pdf" }), true);
  assert.equal(isBlockAnswerFilled("FILE_UPLOAD", { url: "  " }), false);
});

test("buildSegmentedStates produces one chunk per question block and tracks completion", () => {
  const questionBlocks: Array<{ id: string; type: FormBlockType }> = [
    { id: "q1", type: "SHORT_TEXT" },
    { id: "q2", type: "MULTIPLE_CHOICE" },
    { id: "q3", type: "CHECKBOXES" },
    { id: "q4", type: "RATING" },
  ];

  const answers: Record<string, unknown> = {
    q1: "Jane Doe",
    q2: "",
    q3: ["SEO", "Ads"],
    q4: undefined,
  };

  const chunks = buildSegmentedStates(questionBlocks, (block) => answers[block.id]);
  assert.deepEqual(chunks, [true, false, true, false]);
  assert.equal(chunks.length, questionBlocks.length);
});

test("builderSettingsSchema validates card mode, autoAdvance, passAnswersToRedirect, and redirectUrl", () => {
  const cardSettings = builderSettingsSchema.safeParse({
    layoutMode: "one_by_one",
    autoAdvance: true,
    passAnswersToRedirect: true,
    redirectUrl: "https://calendar.tws.com/book",
  });
  assert.equal(cardSettings.success, true);
  if (cardSettings.success) {
    assert.equal(cardSettings.data.layoutMode, "one_by_one");
    assert.equal(cardSettings.data.autoAdvance, true);
    assert.equal(cardSettings.data.passAnswersToRedirect, true);
  }

  const classicSettings = builderSettingsSchema.safeParse({
    layoutMode: "classic",
    autoAdvance: false,
    passAnswersToRedirect: false,
  });
  assert.equal(classicSettings.success, true);

  const invalidLayout = builderSettingsSchema.safeParse({
    layoutMode: "grid",
  });
  assert.equal(invalidLayout.success, false);

  const xssRedirect = builderSettingsSchema.safeParse({
    layoutMode: "one_by_one",
    redirectUrl: "javascript:alert(1)",
  });
  assert.equal(xssRedirect.success, false);

  const dataRedirect = builderSettingsSchema.safeParse({
    layoutMode: "one_by_one",
    redirectUrl: "data:text/html,<script>alert(1)</script>",
  });
  assert.equal(dataRedirect.success, false);
});

test("buildClonedFormPayload defaults templates to one_by_one and honors classic override", () => {
  const source = {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Consultation Booking",
    description: "Book a consultation",
    blocksJson: [{ pageIndex: 0, sortOrder: 0, type: "SHORT_TEXT", label: "Name", required: true }],
    themeJson: { primaryColor: "#4F46E5" },
    settingsJson: { submitLabel: "Send", afterSubmitAction: "thank_you" },
  };

  const defaultClone = buildClonedFormPayload(source);
  assert.deepEqual((defaultClone.settingsJson as { layoutMode?: string }).layoutMode, "one_by_one");
  assert.equal((defaultClone.settingsJson as { autoAdvance?: boolean }).autoAdvance, true);

  const classicClone = buildClonedFormPayload(source, { layoutMode: "classic" });
  assert.equal((classicClone.settingsJson as { layoutMode?: string }).layoutMode, "classic");

  const validReq = cloneFromTemplateSchema.safeParse({
    templateId: "11111111-1111-4111-8111-111111111111",
    layoutMode: "one_by_one",
  });
  assert.equal(validReq.success, true);
});
