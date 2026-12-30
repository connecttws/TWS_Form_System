"use client";

import { Eye, LayoutTemplate, Loader2, Monitor, Search, Smartphone, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FormPreviewRenderer } from "@/components/builder/FormPreviewRenderer";
import { useToast } from "@/components/ui/ToastProvider";
import type { BuilderBlockState } from "@/lib/block-catalog";
import type {
  FormBlockLogicRule,
  FormBlockOption,
  FormBlockType,
  FormBlockValidation,
  FormSettingsConfig,
  FormThemeConfig,
} from "@/types/forms";

export interface GalleryTemplate {
  id: string;
  slug: string;
  title: string;
  category: string;
  useCase: string;
  description: string;
  sortOrder: number;
  themeJson: Partial<FormThemeConfig>;
  settingsJson?: Partial<FormSettingsConfig>;
  blocksJson: Array<{
    pageIndex?: number;
    sortOrder?: number;
    type: FormBlockType;
    label: string;
    description?: string;
    placeholder?: string;
    required?: boolean;
    defaultValue?: string;
    options?: Array<{ id?: string; label: string; value?: string; score?: number }>;
    validation?: FormBlockValidation;
    logic?: FormBlockLogicRule[];
  }>;
}

const PREVIEW_DEFAULT_THEME: FormThemeConfig = {
  primaryColor: "#4F46E5",
  backgroundColor: "#F8FAFC",
  cardColor: "#FFFFFF",
  textColor: "#0F172A",
  fontFamily: "sans",
  borderRadius: "lg",
  coverImageUrl: null,
  logoUrl: null,
};

const PREVIEW_DEFAULT_SETTINGS: FormSettingsConfig = {
  layoutMode: "one_by_one",
  autoAdvance: true,
  passAnswersToRedirect: false,
  submitLabel: "Submit",
  afterSubmitAction: "thank_you",
  thankYouTitle: "Thank you!",
  thankYouMessage: "Your response has been recorded.",
  redirectUrl: null,
  notifyOwnerOnSubmit: true,
  notificationEmail: null,
  isAcceptingResponses: true,
};

function toPreviewBlocks(tpl: GalleryTemplate): BuilderBlockState[] {
  const raw = Array.isArray(tpl.blocksJson) ? tpl.blocksJson : [];
  return raw.map((b, idx) => ({
    clientId: `${tpl.id}-blk-${idx}`,
    pageIndex: typeof b.pageIndex === "number" ? b.pageIndex : 0,
    sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : idx,
    type: b.type,
    label: b.label,
    description: b.description ?? "",
    placeholder: b.placeholder ?? "",
    required: Boolean(b.required),
    defaultValue: b.defaultValue ?? "",
    optionsJson: Array.isArray(b.options)
      ? b.options.map((opt, optIdx): FormBlockOption => ({
          id: opt.id ?? `${tpl.id}-opt-${idx}-${optIdx}`,
          label: opt.label,
          value: opt.value ?? opt.label.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
          score: opt.score,
        }))
      : [],
    validationJson: b.validation ?? {},
    logicJson: Array.isArray(b.logic) ? b.logic : [],
  }));
}

export function TemplatesGalleryClient({ templates }: { templates: GalleryTemplate[] }) {
  const router = useRouter();
  const toast = useToast();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [preferredLayout, setPreferredLayout] = useState<"one_by_one" | "classic">("one_by_one");
  const [previewTemplate, setPreviewTemplate] = useState<GalleryTemplate | null>(null);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [previewLayout, setPreviewLayout] = useState<"one_by_one" | "classic">("one_by_one");
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(templates.map((t) => t.category)));
    return ["All", ...unique];
  }, [templates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((tpl) => {
      const catMatch = selectedCategory === "All" || tpl.category === selectedCategory;
      const tags = Array.isArray(tpl.settingsJson?.tags) ? tpl.settingsJson!.tags : [];
      const textMatch =
        !q ||
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.useCase.toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q));
      return catMatch && textMatch;
    });
  }, [templates, selectedCategory, query]);

  async function handleUseTemplate(
    tpl: GalleryTemplate,
    layoutOverride?: "one_by_one" | "classic"
  ) {
    setError(null);
    setCloningId(tpl.id);
    try {
      const res = await fetch("/api/dashboard/forms/from-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: tpl.id,
          layoutMode: layoutOverride ?? preferredLayout,
        }),
      });
      const data = (await res.json()) as { error?: string; form?: { id: string } };
      if (!res.ok || !data.form) {
        const msg = data.error ?? "Unable to create form from template.";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("Template cloned — opening Builder...");
      router.push(`/dashboard/forms/${data.form.id}/builder`);
      router.refresh();
    } finally {
      setCloningId(null);
    }
  }

  function openTemplatePreview(tpl: GalleryTemplate) {
    setPreviewLayout(preferredLayout);
    setPreviewViewport("desktop");
    setPreviewTemplate(tpl);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Ready-Made Form Templates</h2>
          <p className="text-sm text-slate-500">
            Select a template to clone an independent, fully editable copy into your workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPreferredLayout("one_by_one")}
              className={`rounded-md px-2.5 py-1.5 font-semibold transition ${
                preferredLayout === "one_by_one"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              1 Question / Card
            </button>
            <button
              type="button"
              onClick={() => setPreferredLayout("classic")}
              className={`rounded-md px-2.5 py-1.5 font-semibold transition ${
                preferredLayout === "classic"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              Classic Scroll
            </button>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === cat
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((tpl) => {
          const accent = tpl.themeJson?.primaryColor || "#4F46E5";
          const blocks = Array.isArray(tpl.blocksJson) ? tpl.blocksJson : [];
          return (
            <div
              key={tpl.id}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs tws-card-interactive flex flex-col justify-between hover:border-slate-300"
            >
              <div>
                <div className="h-2 w-full" style={{ backgroundColor: accent }} />
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      <LayoutTemplate className="h-3 w-3" />
                      {tpl.category}
                    </span>
                    <span className="text-[11px] text-slate-400">{blocks.length} blocks</span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">{tpl.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{tpl.description}</p>
                  <p className="mt-3 text-[11px] font-medium text-slate-500">
                    Best for: <span className="text-slate-700">{tpl.useCase}</span>
                  </p>
                  {Array.isArray(tpl.settingsJson?.tags) && tpl.settingsJson!.tags.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {tpl.settingsJson!.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-100"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openTemplatePreview(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  disabled={cloningId === tpl.id}
                  onClick={() => void handleUseTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                >
                  {cloningId === tpl.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {cloningId === tpl.id ? "Cloning..." : "Use Template"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {previewTemplate ? (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-4xl w-full p-5 sm:p-6 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {previewTemplate.category} &bull; {previewTemplate.useCase}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {previewTemplate.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {previewTemplate.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Interactive live preview — test segmented card flow or classic scroll on Desktop or Mobile.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewLayout("one_by_one")}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      previewLayout === "one_by_one"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    1 Question / Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLayout("classic")}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      previewLayout === "classic"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Classic Scroll
                  </button>
                </div>

                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport("desktop")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                      previewViewport === "desktop"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport("mobile")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                      previewViewport === "mobile"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Mobile
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 bg-slate-50/70 dark:bg-slate-950/60 rounded-xl my-3 px-3 space-y-4">
              {Array.isArray(previewTemplate.settingsJson?.implementationRecommendations) &&
              previewTemplate.settingsJson!.implementationRecommendations.length > 0 ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/30 p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">
                    Implementation Recommendations &amp; What To Do
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-emerald-800 dark:text-emerald-300">
                    {previewTemplate.settingsJson!.implementationRecommendations.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <FormPreviewRenderer
                key={`${previewTemplate.id}-${previewLayout}-${previewViewport}`}
                title={previewTemplate.title}
                theme={{ ...PREVIEW_DEFAULT_THEME, ...(previewTemplate.themeJson ?? {}) }}
                settings={{
                  ...PREVIEW_DEFAULT_SETTINGS,
                  ...(previewTemplate.settingsJson ?? {}),
                  layoutMode: previewLayout,
                }}
                blocks={toPreviewBlocks(previewTemplate)}
                viewport={previewViewport}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Clones as:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {previewLayout === "one_by_one"
                    ? "One Question Per Card (Segmented)"
                    : "Classic Scroll"}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={cloningId === previewTemplate.id}
                  onClick={() => void handleUseTemplate(previewTemplate, previewLayout)}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {cloningId === previewTemplate.id ? "Creating copy..." : "Use This Template"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
