import type { Prisma } from "@prisma/client";
import type { TemplateBlockSeed } from "@/lib/templates-catalog";
import type { FormSettingsConfig, FormThemeConfig } from "@/types/forms";

export interface ClonedTemplateSource {
  id: string;
  title: string;
  description: string;
  blocksJson: unknown;
  themeJson: unknown;
  settingsJson: unknown;
}

export interface ClonedFormPayload {
  title: string;
  slug: string;
  description: string;
  templateId: string;
  themeJson: Prisma.InputJsonValue;
  settingsJson: Prisma.InputJsonValue;
  blocks: Array<{
    pageIndex: number;
    sortOrder: number;
    type: TemplateBlockSeed["type"];
    label: string;
    description: string | null;
    placeholder: string | null;
    required: boolean;
    defaultValue: string | null;
    optionsJson: Prisma.InputJsonValue;
    validationJson: Prisma.InputJsonValue;
    logicJson: Prisma.InputJsonValue;
  }>;
}

function deepCloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function slugifyFormTitle(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "untitled-form";
}

/**
 * Produces a completely independent deep-copied Form + FormBlock[] payload from a FormTemplate.
 * Editing the resulting form or its blocks never mutates the source template.
 */
export function buildClonedFormPayload(
  template: ClonedTemplateSource,
  options?: { title?: string; slug?: string; layoutMode?: "classic" | "one_by_one" }
): ClonedFormPayload {
  const rawBlocks = Array.isArray(template.blocksJson)
    ? (deepCloneJson(template.blocksJson) as TemplateBlockSeed[])
    : [];

  const clonedTheme = deepCloneJson(
    (template.themeJson && typeof template.themeJson === "object"
      ? template.themeJson
      : {}) as Partial<FormThemeConfig>
  );

  const rawSettings = deepCloneJson(
    (template.settingsJson && typeof template.settingsJson === "object"
      ? template.settingsJson
      : {}) as Partial<FormSettingsConfig>
  );

  // Strip template-only metadata from cloned live form settings while preserving runtime form settings
  const { tags: _tplTags, implementationRecommendations: _tplRecs, ...runtimeSettings } = rawSettings;

  const clonedSettings: Partial<FormSettingsConfig> = {
    ...runtimeSettings,
    layoutMode: options?.layoutMode ?? rawSettings.layoutMode ?? "one_by_one",
    autoAdvance: rawSettings.autoAdvance ?? true,
  };

  const title = options?.title?.trim() || template.title;
  const slug = slugifyFormTitle(options?.slug?.trim() || title);

  return {
    title,
    slug,
    description: template.description,
    templateId: template.id,
    themeJson: clonedTheme as Prisma.InputJsonValue,
    settingsJson: clonedSettings as Prisma.InputJsonValue,
    blocks: rawBlocks.map((block, idx) => ({
      pageIndex: typeof block.pageIndex === "number" ? block.pageIndex : 0,
      sortOrder: typeof block.sortOrder === "number" ? block.sortOrder : idx,
      type: block.type,
      label: block.label,
      description: block.description ?? null,
      placeholder: block.placeholder ?? null,
      required: Boolean(block.required),
      defaultValue: block.defaultValue ?? null,
      optionsJson: (Array.isArray(block.options) ? block.options : []) as unknown as Prisma.InputJsonValue,
      validationJson: (block.validation ?? {}) as unknown as Prisma.InputJsonValue,
      logicJson: (Array.isArray(block.logic) ? block.logic : []) as unknown as Prisma.InputJsonValue,
    })),
  };
}
