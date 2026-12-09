import type { FormBlockType } from "@/types/forms";

const NON_INPUT_TYPES = new Set<FormBlockType>([
  "HEADING",
  "PARAGRAPH",
  "MEDIA",
  "DIVIDER",
  "PAGE_BREAK",
]);

const INSTANT_ADVANCE_TYPES = new Set<FormBlockType>([
  "MULTIPLE_CHOICE",
  "DROPDOWN",
  "RATING",
  "SCALE",
]);

export function isInputQuestionBlock(type: FormBlockType): boolean {
  return !NON_INPUT_TYPES.has(type);
}

export function isInstantAdvanceBlock(type: FormBlockType): boolean {
  return INSTANT_ADVANCE_TYPES.has(type);
}

export function isBlockAnswerFilled(type: FormBlockType, value: unknown): boolean {
  if (type === "CHECKBOXES") {
    return Array.isArray(value) && value.length > 0;
  }
  if (type === "FILE_UPLOAD") {
    if (typeof value === "string") return value.trim().length > 0;
    if (value && typeof value === "object") {
      return typeof (value as { url?: unknown }).url === "string" &&
        ((value as { url: string }).url.trim().length > 0);
    }
    return false;
  }
  if (value === undefined || value === null) return false;
  return String(value).trim().length > 0;
}

export function buildSegmentedStates<T extends { type: FormBlockType }>(
  questionBlocks: T[],
  getValue: (block: T) => unknown
): boolean[] {
  return questionBlocks.map((block) => isBlockAnswerFilled(block.type, getValue(block)));
}
