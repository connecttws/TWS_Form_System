import assert from "node:assert/strict";
import test from "node:test";
import {
  BLOCK_CATALOG,
  createDefaultBuilderBlock,
  isChoiceBlockType,
  isInputBlockType,
} from "../src/lib/block-catalog";
import {
  normalizeBuilderBlocksOrder,
  saveFormBuilderSchema,
} from "../src/lib/builder-validators";

test("BLOCK_CATALOG covers all 16 form block types and default factory produces valid blocks", () => {
  assert.equal(BLOCK_CATALOG.length, 16);
  const types = new Set(BLOCK_CATALOG.map((b) => b.type));
  assert.equal(types.size, 16);

  const mc = createDefaultBuilderBlock("MULTIPLE_CHOICE", 0);
  assert.equal(mc.optionsJson.length, 2);
  assert.equal(isChoiceBlockType("MULTIPLE_CHOICE"), true);
  assert.equal(isChoiceBlockType("SHORT_TEXT"), false);
  assert.equal(isInputBlockType("HEADING"), false);
  assert.equal(isInputBlockType("PAGE_BREAK"), false);
  assert.equal(isInputBlockType("EMAIL"), true);
});

test("normalizeBuilderBlocksOrder computes sequential sortOrder and increments pageIndex after PAGE_BREAK", () => {
  const input = [
    { type: "HEADING" as const, label: "Step 1" },
    { type: "SHORT_TEXT" as const, label: "Name" },
    { type: "PAGE_BREAK" as const, label: "Next" },
    { type: "EMAIL" as const, label: "Email" },
    { type: "PAGE_BREAK" as const, label: "Next 2" },
    { type: "RATING" as const, label: "Rating" },
  ];

  const normalized = normalizeBuilderBlocksOrder(input);
  assert.deepEqual(
    normalized.map((b) => ({ sortOrder: b.sortOrder, pageIndex: b.pageIndex })),
    [
      { sortOrder: 0, pageIndex: 0 },
      { sortOrder: 1, pageIndex: 0 },
      { sortOrder: 2, pageIndex: 0 },
      { sortOrder: 3, pageIndex: 1 },
      { sortOrder: 4, pageIndex: 1 },
      { sortOrder: 5, pageIndex: 2 },
    ]
  );
});

test("saveFormBuilderSchema validates complete 3-panel builder save payloads", () => {
  const ok = saveFormBuilderSchema.safeParse({
    title: "Client Intake",
    slug: "client-intake",
    description: "Tell us about your project",
    status: "PUBLISHED",
    themeJson: {
      primaryColor: "#4F46E5",
      backgroundColor: "#F8FAFC",
      cardColor: "#FFFFFF",
      textColor: "#0F172A",
      fontFamily: "sans",
      borderRadius: "lg",
    },
    settingsJson: {
      submitLabel: "Send Intake",
      afterSubmitAction: "thank_you",
      thankYouTitle: "Thanks!",
      thankYouMessage: "We received your submission.",
      notifyOwnerOnSubmit: true,
      isAcceptingResponses: true,
    },
    blocks: [
      {
        type: "SHORT_TEXT",
        label: "Company Name",
        required: true,
        optionsJson: [],
        validationJson: { minLength: 2 },
        logicJson: [],
      },
    ],
  });
  assert.equal(ok.success, true);

  const emptyBlocks = saveFormBuilderSchema.safeParse({
    title: "Empty",
    slug: "empty",
    status: "DRAFT",
    themeJson: {},
    settingsJson: {},
    blocks: [],
  });
  assert.equal(emptyBlocks.success, false);
});
