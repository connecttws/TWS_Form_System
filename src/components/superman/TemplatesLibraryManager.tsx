"use client";

import { Eye, LayoutTemplate, Plus, Power, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export interface MasterTemplateRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  useCase: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  blocksJson: Array<{
    type: string;
    label: string;
    required?: boolean;
  }>;
  _count: { forms: number };
}

interface TemplatesLibraryManagerProps {
  initialTemplates: MasterTemplateRow[];
}

export function TemplatesLibraryManager({ initialTemplates }: TemplatesLibraryManagerProps) {
  const router = useRouter();
  const [templates, setTemplates] = useState<MasterTemplateRow[]>(initialTemplates);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<MasterTemplateRow | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Edit form state
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editUseCase, setEditUseCase] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSortOrder, setEditSortOrder] = useState(1);

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCategory, setNewCategory] = useState("General Business");
  const [newUseCase, setNewUseCase] = useState("General business");
  const [newDescription, setNewDescription] = useState("");

  async function reloadTemplates() {
    const res = await fetch("/api/superman/templates");
    if (res.ok) {
      const data = (await res.json()) as { templates: MasterTemplateRow[] };
      setTemplates(data.templates);
    }
  }

  function startEdit(tpl: MasterTemplateRow) {
    setEditingId(tpl.id);
    setEditTitle(tpl.title);
    setEditCategory(tpl.category);
    setEditUseCase(tpl.useCase);
    setEditDescription(tpl.description);
    setEditSortOrder(tpl.sortOrder);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setError(null);
    setBusyId(editingId);
    try {
      const res = await fetch(`/api/superman/templates/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          category: editCategory,
          useCase: editUseCase,
          description: editDescription,
          sortOrder: Number(editSortOrder),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update template.");
        return;
      }
      setEditingId(null);
      await reloadTemplates();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(tpl: MasterTemplateRow) {
    setError(null);
    setBusyId(tpl.id);
    try {
      const res = await fetch(`/api/superman/templates/${tpl.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !tpl.isActive }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to toggle template.");
        return;
      }
      await reloadTemplates();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateTemplate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusyId("create");
    try {
      const res = await fetch("/api/superman/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          slug: newSlug,
          category: newCategory,
          useCase: newUseCase,
          description: newDescription,
          sortOrder: templates.length + 1,
          blocksJson: [
            {
              pageIndex: 0,
              sortOrder: 0,
              type: "HEADING",
              label: newTitle,
              description: newDescription,
              required: false,
            },
            {
              pageIndex: 0,
              sortOrder: 1,
              type: "SHORT_TEXT",
              label: "Full Name",
              placeholder: "Enter your name",
              required: true,
            },
            {
              pageIndex: 0,
              sortOrder: 2,
              type: "EMAIL",
              label: "Email Address",
              placeholder: "you@company.com",
              required: true,
            },
          ],
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to create template.");
        return;
      }
      setNewTitle("");
      setNewSlug("");
      setNewDescription("");
      setShowCreate(false);
      await reloadTemplates();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Master Template Library</h2>
          <p className="text-sm text-slate-500">
            Manage platform-wide templates. Customer forms clone templates independently and are never mutated by template updates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "Add Master Template"}
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form
          onSubmit={handleCreateTemplate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">New Master Template</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Title</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Podcast Guest Intake"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Slug</label>
              <input
                required
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value.toLowerCase())}
                placeholder="podcast-guest-intake"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Category</label>
              <input
                required
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Use Case</label>
              <input
                required
                value={newUseCase}
                onChange={(e) => setNewUseCase(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Description</label>
              <input
                required
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Collect guest bio, topic ideas, and headshot before recording."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busyId === "create"}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busyId === "create" ? "Saving..." : "Create Template"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {templates.map((tpl) => {
          const isEditing = editingId === tpl.id;
          const blocks = Array.isArray(tpl.blocksJson) ? tpl.blocksJson : [];
          return (
            <div
              key={tpl.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              {isEditing ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold"
                    />
                    <input
                      required
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editSortOrder}
                      onChange={(e) => setEditSortOrder(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <input
                      required
                      value={editUseCase}
                      onChange={(e) => setEditUseCase(e.target.value)}
                      className="col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <textarea
                      required
                      rows={2}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busyId === tpl.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                          <LayoutTemplate className="h-3 w-3" />
                          {tpl.category}
                        </span>
                        <h3 className="mt-2 text-base font-semibold text-slate-900">
                          {tpl.sortOrder}. {tpl.title}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          tpl.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {tpl.isActive ? "Active" : "Hidden"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{tpl.description}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      {blocks.length} blocks &bull; {tpl._count.forms} cloned forms &bull;{" "}
                      <span className="font-mono">{tpl.slug}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect Blocks
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(tpl)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit Meta
                      </button>
                      <button
                        type="button"
                        disabled={busyId === tpl.id}
                        onClick={() => void handleToggleActive(tpl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Power className="h-3 w-3" />
                        {tpl.isActive ? "Hide" : "Enable"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {previewTemplate ? (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-indigo-600 dark:text-indigo-400">
                  {previewTemplate.category}
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {previewTemplate.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
            <div className="space-y-2">
              {previewTemplate.blocksJson.map((block, index) => (
                <div
                  key={`${block.label}-${index}`}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {block.label}
                      {block.required ? <span className="text-red-500 ml-1">*</span> : null}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {block.type}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400">#{index + 1}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
