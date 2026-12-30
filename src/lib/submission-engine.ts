import type { FormBlockType, Prisma } from "@prisma/client";
import type { FormBlockOption, FormBlockValidation } from "@/types/forms";

export interface SubmittableBlock {
  id: string;
  type: FormBlockType;
  label: string;
  required: boolean;
  optionsJson: unknown;
  validationJson: unknown;
}

export interface NormalizedAnswerRecord {
  blockId: string;
  blockLabelSnapshot: string;
  blockTypeSnapshot: FormBlockType;
  valueText: string | null;
  valueJson: Prisma.InputJsonValue | undefined;
  fileUrl: string | null;
}

export interface SubmissionValidationResult {
  ok: true;
  respondentName: string | null;
  respondentEmail: string | null;
  respondentPhone: string | null;
  alternateEmails: string[];
  alternatePhones: string[];
  totalScore: number | null;
  answers: NormalizedAnswerRecord[];
}

export interface SubmissionValidationFailure {
  ok: false;
  error: string;
  fieldErrors: Record<string, string>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NON_INPUT_TYPES = new Set<FormBlockType>([
  "HEADING",
  "PARAGRAPH",
  "MEDIA",
  "DIVIDER",
  "PAGE_BREAK",
]);

const NON_PERSON_NAME_LABEL =
  /\b(company|business|clinic|brand|agency|organization|org|coach|doctor|city|state|country|street|address|product|course)\b/i;
const FIRST_NAME_LABEL = /\b(first\s*name|fname|given\s*name)\b/i;
const LAST_NAME_LABEL = /\b(last\s*name|lname|surname|family\s*name)\b/i;
const FULL_NAME_LABEL = /\b(full\s*name|your\s*name|applicant\s*name|client\s*name|lead\s*name|^name$)\b/i;
const EMAIL_LABEL = /\b(e[-\s]?mail|work\s*email|business\s*email|official\s*email|personal\s*email|mail)\b/i;
const PHONE_LABEL = /\b(phone|whatsapp|wa\s*(no|num|number)|mobile|mob|cell|telephone|tel|contact\s*(no|num|number)|call\s*(no|num|number))\b/i;
const NON_PHONE_NUMERIC_LABEL = /\b(age|weight|height|pin|pincode|zip|zipcode|budget|income|otp|year|date|dob)\b/i;

export function validateAndNormalizeSubmission(
  blocks: SubmittableBlock[],
  rawAnswers: Record<string, unknown>
): SubmissionValidationResult | SubmissionValidationFailure {
  const fieldErrors: Record<string, string> = {};
  const normalizedAnswers: NormalizedAnswerRecord[] = [];

  let respondentEmail: string | null = null;
  let respondentPhone: string | null = null;
  let fullNameCandidate: string | null = null;
  let firstNameCandidate: string | null = null;
  let lastNameCandidate: string | null = null;
  const collectedEmails: string[] = [];
  const collectedPhones: string[] = [];
  let scoreSum = 0;
  let hasScoredAnswer = false;

  for (const block of blocks) {
    if (NON_INPUT_TYPES.has(block.type)) continue;

    const rawValue = rawAnswers[block.id];
    const validation = (
      block.validationJson && typeof block.validationJson === "object"
        ? block.validationJson
        : {}
    ) as FormBlockValidation;
    const options = Array.isArray(block.optionsJson)
      ? (block.optionsJson as FormBlockOption[])
      : [];

    if (block.type === "CHECKBOXES") {
      const selectedValues = Array.isArray(rawValue)
        ? rawValue.map((v) => String(v).trim()).filter(Boolean)
        : [];

      if (block.required && selectedValues.length === 0) {
        fieldErrors[block.id] = `${block.label} requires at least one selection.`;
        continue;
      }

      if (selectedValues.length > 0) {
        const optionMap = new Map(options.map((o) => [o.value, o]));
        const labels: string[] = [];
        for (const val of selectedValues) {
          const opt = optionMap.get(val);
          if (!opt && options.length > 0) {
            fieldErrors[block.id] = `Invalid option selected for ${block.label}.`;
            break;
          }
          labels.push(opt?.label ?? val);
          if (typeof opt?.score === "number") {
            scoreSum += opt.score;
            hasScoredAnswer = true;
          }
        }
        if (fieldErrors[block.id]) continue;

        normalizedAnswers.push({
          blockId: block.id,
          blockLabelSnapshot: block.label,
          blockTypeSnapshot: block.type,
          valueText: labels.join(", "),
          valueJson: selectedValues as unknown as Prisma.InputJsonValue,
          fileUrl: null,
        });
      }
      continue;
    }

    if (block.type === "FILE_UPLOAD") {
      const fileObj =
        rawValue && typeof rawValue === "object"
          ? (rawValue as { url?: unknown; name?: unknown })
          : null;
      const fileUrl =
        typeof rawValue === "string"
          ? rawValue.trim()
          : typeof fileObj?.url === "string"
            ? fileObj.url.trim()
            : "";
      const fileName = typeof fileObj?.name === "string" ? fileObj.name.trim() : fileUrl;

      if (block.required && !fileUrl) {
        fieldErrors[block.id] = `${block.label} requires a file upload.`;
        continue;
      }

      if (fileUrl) {
        if (!fileUrl.startsWith("/uploads/") && !fileUrl.startsWith("https://")) {
          fieldErrors[block.id] = `Invalid file URL for ${block.label}.`;
          continue;
        }
        normalizedAnswers.push({
          blockId: block.id,
          blockLabelSnapshot: block.label,
          blockTypeSnapshot: block.type,
          valueText: fileName || "Uploaded file",
          valueJson: fileObj ? (fileObj as unknown as Prisma.InputJsonValue) : undefined,
          fileUrl,
        });
      }
      continue;
    }

    const strVal = rawValue === undefined || rawValue === null ? "" : String(rawValue).trim();

    if (block.required && !strVal) {
      fieldErrors[block.id] = `${block.label} is required.`;
      continue;
    }

    if (!strVal) continue;

    if (block.type === "EMAIL") {
      if (!EMAIL_REGEX.test(strVal)) {
        fieldErrors[block.id] = `Please enter a valid email address for ${block.label}.`;
        continue;
      }
      const lowerEmail = strVal.toLowerCase();
      if (!collectedEmails.includes(lowerEmail)) collectedEmails.push(lowerEmail);
      if (!respondentEmail) {
        respondentEmail = lowerEmail;
      }
    }

    if (block.type === "PHONE") {
      const digits = strVal.replace(/\D/g, "");
      if (digits.length >= 7 && digits.length <= 15) {
        if (!collectedPhones.includes(digits)) collectedPhones.push(digits);
        if (!respondentPhone) {
          respondentPhone = digits;
        }
      }
    }

    if (block.type === "SHORT_TEXT") {
      if (EMAIL_REGEX.test(strVal)) {
        const lowerEmail = strVal.toLowerCase();
        if (!collectedEmails.includes(lowerEmail)) collectedEmails.push(lowerEmail);
        if (!respondentEmail) respondentEmail = lowerEmail;
      } else if (
        PHONE_LABEL.test(block.label) &&
        !NON_PHONE_NUMERIC_LABEL.test(block.label)
      ) {
        const digits = strVal.replace(/\D/g, "");
        if (digits.length >= 7 && digits.length <= 15) {
          if (!collectedPhones.includes(digits)) collectedPhones.push(digits);
          if (!respondentPhone) respondentPhone = digits;
        }
      } else if (!NON_PERSON_NAME_LABEL.test(block.label)) {
        if (FIRST_NAME_LABEL.test(block.label) && !firstNameCandidate) {
          firstNameCandidate = strVal;
        } else if (LAST_NAME_LABEL.test(block.label) && !lastNameCandidate) {
          lastNameCandidate = strVal;
        } else if (FULL_NAME_LABEL.test(block.label) && !fullNameCandidate) {
          fullNameCandidate = strVal;
        }
      }
    }

    if (block.type === "SHORT_TEXT" || block.type === "LONG_TEXT") {
      if (typeof validation.minLength === "number" && strVal.length < validation.minLength) {
        fieldErrors[block.id] =
          `${block.label} must be at least ${validation.minLength} characters.`;
        continue;
      }
      if (typeof validation.maxLength === "number" && strVal.length > validation.maxLength) {
        fieldErrors[block.id] =
          `${block.label} must be at most ${validation.maxLength} characters.`;
        continue;
      }
    }

    if (block.type === "RATING" || block.type === "SCALE") {
      const numVal = Number(strVal);
      const min = validation.min ?? 1;
      const max = validation.max ?? (block.type === "RATING" ? 5 : 10);
      if (!Number.isFinite(numVal) || numVal < min || numVal > max) {
        fieldErrors[block.id] = `${block.label} must be between ${min} and ${max}.`;
        continue;
      }
      scoreSum += Math.round(numVal);
      hasScoredAnswer = true;
    }

    if (block.type === "MULTIPLE_CHOICE" || block.type === "DROPDOWN") {
      const opt = options.find((o) => o.value === strVal);
      if (!opt && options.length > 0) {
        fieldErrors[block.id] = `Invalid option selected for ${block.label}.`;
        continue;
      }
      if (typeof opt?.score === "number") {
        scoreSum += opt.score;
        hasScoredAnswer = true;
      }
      normalizedAnswers.push({
        blockId: block.id,
        blockLabelSnapshot: block.label,
        blockTypeSnapshot: block.type,
        valueText: opt?.label ?? strVal,
        valueJson: { value: strVal, label: opt?.label ?? strVal } as Prisma.InputJsonValue,
        fileUrl: null,
      });
      continue;
    }

    normalizedAnswers.push({
      blockId: block.id,
      blockLabelSnapshot: block.label,
      blockTypeSnapshot: block.type,
      valueText: strVal,
      valueJson: undefined,
      fileUrl: null,
    });
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstError = Object.values(fieldErrors)[0] ?? "Please check your form answers.";
    return { ok: false, error: firstError, fieldErrors };
  }

  const respondentName =
    (fullNameCandidate || [firstNameCandidate, lastNameCandidate].filter(Boolean).join(" "))
      .replace(/\s+/g, " ")
      .trim() || null;

  return {
    ok: true,
    respondentName,
    respondentEmail,
    respondentPhone,
    alternateEmails: collectedEmails.filter((e) => e !== respondentEmail),
    alternatePhones: collectedPhones.filter((p) => p !== respondentPhone),
    totalScore: hasScoredAnswer ? scoreSum : null,
    answers: normalizedAnswers,
  };
}

