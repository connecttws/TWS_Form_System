"use client";

import { Eye, LayoutTemplate, Search, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export interface GalleryTemplate {
  id: string;
  slug: string;
  title: string;
  category: string;
  useCase: string;
  description: string;
  sortOrder: number;
  themeJson: { primaryColor?: string };
  blocksJson: Array<{
    type: string;
    label: string;
    description?: string;
    placeholder?: string;
    required?: boolean;
    options?: Array<{ label: string }>;
  }>;
}

export function TemplatesGalleryClient({ templates }: { templates: GalleryTemplate[] }) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [previewTemplate, setPreviewTemplate] = useState<GalleryTemplate | null>(null);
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
      const textMatch =
        !q ||
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.useCase.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [templates, selectedCategory, query]);

  async function handleUseTemplate(tpl: GalleryTemplate) {
    setError(null);
    setCloningId(tpl.id);
    try {
      const res = await fetch("/api/dashboard/forms/from-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: tpl.id }),
      });
      const data = (await res.json()) as { error?: string; form?: { id: string } };
      if (!res.ok || !data.form) {
        setError(data.error ?? "Unable to create form from template.");
        return;
      }
      router.push(`/dashboard/forms/${data.form.id}/builder`);
      router.refresh();
    } finally {
      setCloningId(null);
    }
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

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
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
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col justify-between hover:border-slate-300 transition"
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
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  disabled={cloningId === tpl.id}
                  onClick={() => void handleUseTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {cloningId === tpl.id ? "Cloning..." : "Use Template"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {previewTemplate ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-xl space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                  {previewTemplate.category} &bull; {previewTemplate.useCase}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900">{previewTemplate.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{previewTemplate.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <div className="space-y-3">
              {previewTemplate.blocksJson.map((block, idx) => (
                <div key={`${block.label}-${idx}`} className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70">
                  {block.type === "HEADING" ? (
                    <div>
                      <p className="text-base font-bold text-slate-900">{block.label}</p>
                      {block.description ? (
                        <p className="mt-1 text-xs text-slate-500">{block.description}</p>
                      ) : null}
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {block.label}
                        {block.required ? <span className="text-red-500 ml-1">*</span> : null}
                      </p>
                      {block.options && block.options.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {block.options.map((opt) => (
                            <span
                              key={opt.label}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                            >
                              {opt.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-400">
                          {block.placeholder || `${block.type} input`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={cloningId === previewTemplate.id}
                onClick={() => void handleUseTemplate(previewTemplate)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {cloningId === previewTemplate.id ? "Creating copy..." : "Use This Template"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
