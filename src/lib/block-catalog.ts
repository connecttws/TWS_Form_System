import type {
  FormBlockLogicRule,
  FormBlockOption,
  FormBlockType,
  FormBlockValidation,
} from "@/types/forms";

export interface BlockCatalogItem {
  type: FormBlockType;
  label: string;
  group: "Layout & Content" | "Text & Contact" | "Choices & Dates" | "Ratings & Uploads";
  description: string;
}

export const BLOCK_CATALOG: BlockCatalogItem[] = [
  { type: "HEADING", label: "Heading", group: "Layout & Content", description: "Section title or banner" },
  { type: "PARAGRAPH", label: "Paragraph", group: "Layout & Content", description: "Explanatory text block" },
  { type: "MEDIA", label: "Image / Video", group: "Layout & Content", description: "Embed visual media URL" },
  { type: "DIVIDER", label: "Divider", group: "Layout & Content", description: "Visual horizontal separator" },
  { type: "PAGE_BREAK", label: "Page Break", group: "Layout & Content", description: "Split form into steps" },
  { type: "SHORT_TEXT", label: "Short Answer", group: "Text & Contact", description: "Single-line text field" },
  { type: "LONG_TEXT", label: "Long Answer", group: "Text & Contact", description: "Multi-line paragraph response" },
  { type: "EMAIL", label: "Email", group: "Text & Contact", description: "Validated email address" },
  { type: "PHONE", label: "Phone", group: "Text & Contact", description: "Telephone / WhatsApp number" },
  { type: "MULTIPLE_CHOICE", label: "Multiple Choice", group: "Choices & Dates", description: "Single-select radio list" },
  { type: "CHECKBOXES", label: "Checkboxes", group: "Choices & Dates", description: "Multi-select option list" },
  { type: "DROPDOWN", label: "Dropdown", group: "Choices & Dates", description: "Compact select menu" },
  { type: "DATE_TIME", label: "Date & Time", group: "Choices & Dates", description: "Date or appointment picker" },
  { type: "RATING", label: "Star Rating", group: "Ratings & Uploads", description: "1 to 5 star rating" },
  { type: "SCALE", label: "Linear Scale", group: "Ratings & Uploads", description: "Numeric opinion scale" },
  { type: "FILE_UPLOAD", label: "File Upload", group: "Ratings & Uploads", description: "Resume, logo, or PDF upload" },
];

export interface BuilderBlockState {
  clientId: string;
  id?: string;
  pageIndex: number;
  sortOrder: number;
  type: FormBlockType;
  label: string;
  description: string;
  placeholder: string;
  required: boolean;
  defaultValue: string;
  optionsJson: FormBlockOption[];
  validationJson: FormBlockValidation;
  logicJson: FormBlockLogicRule[];
}

export function isChoiceBlockType(type: FormBlockType): boolean {
  return type === "MULTIPLE_CHOICE" || type === "CHECKBOXES" || type === "DROPDOWN";
}

export function isInputBlockType(type: FormBlockType): boolean {
  return (
    type !== "HEADING" &&
    type !== "PARAGRAPH" &&
    type !== "MEDIA" &&
    type !== "DIVIDER" &&
    type !== "PAGE_BREAK"
  );
}

export function createDefaultBuilderBlock(
  type: FormBlockType,
  sortOrder: number
): BuilderBlockState {
  const uid = `${type.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const defaultLabels: Record<FormBlockType, string> = {
    HEADING: "Section Heading",
    PARAGRAPH: "Add helpful instructions or context here.",
    SHORT_TEXT: "Short Answer Question",
    LONG_TEXT: "Detailed Response",
    EMAIL: "Email Address",
    PHONE: "Phone Number",
    MULTIPLE_CHOICE: "Choose One Option",
    CHECKBOXES: "Select All That Apply",
    DROPDOWN: "Select an Option",
    DATE_TIME: "Preferred Date & Time",
    RATING: "Rate Your Experience",
    SCALE: "How likely are you to recommend us?",
    FILE_UPLOAD: "Upload File",
    MEDIA: "Media Banner",
    DIVIDER: "Section Divider",
    PAGE_BREAK: "Next Step",
  };

  const defaultOptions: FormBlockOption[] = isChoiceBlockType(type)
    ? [
        { id: `${uid}-opt1`, label: "Option 1", value: "option_1" },
        { id: `${uid}-opt2`, label: "Option 2", value: "option_2" },
      ]
    : [];

  const defaultValidation: FormBlockValidation =
    type === "RATING"
      ? { min: 1, max: 5 }
      : type === "SCALE"
        ? { min: 1, max: 10 }
        : type === "FILE_UPLOAD"
          ? { maxFileSizeMb: 10, acceptedFileTypes: [".pdf", ".png", ".jpg"] }
          : {};

  return {
    clientId: uid,
    pageIndex: 0,
    sortOrder,
    type,
    label: defaultLabels[type],
    description: "",
    placeholder: type === "EMAIL" ? "you@company.com" : type === "PHONE" ? "+91 98765 43210" : "",
    required: false,
    defaultValue: "",
    optionsJson: defaultOptions,
    validationJson: defaultValidation,
    logicJson: [],
  };
}
