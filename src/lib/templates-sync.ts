import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { INITIAL_FORM_TEMPLATES } from "@/lib/templates-catalog";

const globalSync = globalThis as typeof globalThis & {
  __twsCatalogTemplatesSynced?: boolean;
  __twsCatalogTemplatesPromise?: Promise<void> | null;
};

/**
 * Ensures all built-in templates from `INITIAL_FORM_TEMPLATES` exist in `form_templates`
 * without overwriting any existing templates customized by SuperMan Admin.
 */
export async function ensureCatalogTemplatesSynced(): Promise<void> {
  if (globalSync.__twsCatalogTemplatesSynced) return;
  if (globalSync.__twsCatalogTemplatesPromise) {
    return globalSync.__twsCatalogTemplatesPromise;
  }

  const p = (async () => {
    try {
      const existing = await prisma.formTemplate.findMany({
        select: { slug: true },
      });
      const existingSlugs = new Set(existing.map((e) => e.slug));
      const missing = INITIAL_FORM_TEMPLATES.filter((t) => !existingSlugs.has(t.slug));

      for (const tpl of missing) {
        await prisma.formTemplate.upsert({
          where: { slug: tpl.slug },
          update: {},
          create: {
            slug: tpl.slug,
            title: tpl.title,
            category: tpl.category,
            useCase: tpl.useCase,
            description: tpl.description,
            sortOrder: tpl.sortOrder,
            blocksJson: tpl.blocks as unknown as Prisma.InputJsonValue,
            themeJson: tpl.theme as unknown as Prisma.InputJsonValue,
            settingsJson: {
              ...tpl.settings,
              ...(tpl.tags ? { tags: tpl.tags } : {}),
              ...(tpl.implementationRecommendations
                ? { implementationRecommendations: tpl.implementationRecommendations }
                : {}),
            } as unknown as Prisma.InputJsonValue,
            isActive: true,
          },
        });
      }

      globalSync.__twsCatalogTemplatesSynced = true;
    } catch (err) {
      console.warn(
        "[Template Catalog Sync] Notice:",
        err instanceof Error ? err.message : err
      );
    } finally {
      globalSync.__twsCatalogTemplatesPromise = null;
    }
  })();

  globalSync.__twsCatalogTemplatesPromise = p;
  return p;
}
