"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Globe,
  GripVertical,
  Inbox,
  Link2,
  Loader2,
  Monitor,
  Plus,
  Save,
  Share2,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BlockInspectorPanel } from "@/components/builder/BlockInspectorPanel";
import { FormPreviewRenderer } from "@/components/builder/FormPreviewRenderer";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ConnectCrmModal } from "@/components/dashboard/ConnectCrmModal";
import { PendingLink } from "@/components/ui/NavigationProgress";
import { useToast } from "@/components/ui/ToastProvider";
import {
  BLOCK_CATALOG,
  createDefaultBuilderBlock,
  type BuilderBlockState,
} from "@/lib/block-catalog";
import type { FormBlockType, FormSettingsConfig, FormThemeConfig } from "@/types/forms";

export interface BuilderInitialForm {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  accountSlug: string;
  themeJson: FormThemeConfig;
  settingsJson: FormSettingsConfig;
  blocks: BuilderBlockState[];
}

export function FormBuilderWorkspace({ initialForm }: { initialForm: BuilderInitialForm }) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(initialForm.title);
  const [slug, setSlug] = useState(initialForm.slug);
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED" | "ARCHIVED">(initialForm.status);
  const [theme, setTheme] = useState<FormThemeConfig>(initialForm.themeJson);
  const [settings, setSettings] = useState<FormSettingsConfig>(initialForm.settingsJson);
  const [blocks, setBlocks] = useState<BuilderBlockState[]>(initialForm.blocks);

  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    initialForm.blocks[0]?.clientId ?? null
  );
  const [mode, setMode] = useState<"edit" | "desktop" | "mobile">("edit");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCrmModal, setShowCrmModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [draggedNewType, setDraggedNewType] = useState<FormBlockType | null>(null);

  const selectedBlock = useMemo(
    () => blocks.find((b) => b.clientId === selectedClientId) ?? null,
    [blocks, selectedClientId]
  );

  const groupedCatalog = useMemo(() => {
    const groups = new Map<string, typeof BLOCK_CATALOG>();
    for (const item of BLOCK_CATALOG) {
      const existing = groups.get(item.group) ?? [];
      existing.push(item);
      groups.set(item.group, existing);
    }
    return Array.from(groups.entries());
  }, []);

  function markDirty() {
    setDirty(true);
    setError(null);
  }

  function appendBlock(type: FormBlockType, insertAtIndex?: number) {
    const nextBlock = createDefaultBuilderBlock(type, blocks.length);
    setBlocks((prev) => {
      const copy = [...prev];
      if (insertAtIndex !== undefined && insertAtIndex >= 0 && insertAtIndex <= copy.length) {
        copy.splice(insertAtIndex, 0, nextBlock);
      } else {
        copy.push(nextBlock);
      }
      return copy;
    });
    setSelectedClientId(nextBlock.clientId);
    markDirty();
  }

  function updateBlock(updated: BuilderBlockState) {
    setBlocks((prev) => prev.map((b) => (b.clientId === updated.clientId ? updated : b)));
    markDirty();
  }

  function duplicateBlock(index: number) {
    const src = blocks[index];
    if (!src) return;
    const copy: BuilderBlockState = {
      ...JSON.parse(JSON.stringify(src)),
      id: undefined,
      clientId: `${src.type.toLowerCase()}-dup-${Date.now()}`,
      label: `${src.label} (Copy)`,
    };
    setBlocks((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setSelectedClientId(copy.clientId);
    markDirty();
  }

  function deleteBlock(index: number) {
    if (blocks.length <= 1) {
      setError("A form must contain at least one block.");
      return;
    }
    const target = blocks[index];
    const next = blocks.filter((_, idx) => idx !== index);
    setBlocks(next);
    if (target && selectedClientId === target.clientId) {
      setSelectedClientId(next[Math.max(0, index - 1)]?.clientId ?? null);
    }
    markDirty();
  }

  function moveBlock(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= blocks.length || fromIndex === toIndex) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    markDirty();
  }

  async function saveForm(overrideStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED"): Promise<boolean> {
    setSaving(true);
    setError(null);
    const nextStatus = overrideStatus ?? status;
    try {
      const res = await fetch(`/api/dashboard/forms/${initialForm.id}/builder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          description: initialForm.description,
          status: nextStatus,
          themeJson: theme,
          settingsJson: settings,
          blocks: blocks.map((b, idx) => ({
            id: b.id,
            pageIndex: b.pageIndex,
            sortOrder: idx,
            type: b.type,
            label: b.label,
            description: b.description || null,
            placeholder: b.placeholder || null,
            required: b.required,
            defaultValue: b.defaultValue || null,
            optionsJson: b.optionsJson,
            validationJson: b.validationJson,
            logicJson: b.logicJson,
          })),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        form?: {
          status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
          slug: string;
          blocks: Array<{
            id: string;
            pageIndex: number;
            sortOrder: number;
            type: FormBlockType;
            label: string;
            description: string | null;
            placeholder: string | null;
            required: boolean;
            defaultValue: string | null;
            optionsJson: BuilderBlockState["optionsJson"];
            validationJson: BuilderBlockState["validationJson"];
            logicJson: BuilderBlockState["logicJson"];
          }>;
        };
      };

      if (!res.ok || !data.form) {
        const msg = data.error ?? "Failed to save form.";
        setError(msg);
        toast.error(msg);
        return false;
      }

      setStatus(data.form.status);
      setSlug(data.form.slug);
      setBlocks(
        data.form.blocks.map((b) => ({
          clientId: b.id,
          id: b.id,
          pageIndex: b.pageIndex,
          sortOrder: b.sortOrder,
          type: b.type,
          label: b.label,
          description: b.description ?? "",
          placeholder: b.placeholder ?? "",
          required: b.required,
          defaultValue: b.defaultValue ?? "",
          optionsJson: Array.isArray(b.optionsJson) ? b.optionsJson : [],
          validationJson: b.validationJson ?? {},
          logicJson: Array.isArray(b.logicJson) ? b.logicJson : [],
        }))
      );
      setDirty(false);
      setSavedAt(new Date().toLocaleTimeString());
      toast.success(nextStatus === "PUBLISHED" ? "Form published and live!" : "Form changes saved.");
      router.refresh();
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishAndShare() {
    const ok = await saveForm("PUBLISHED");
    if (ok) {
      setShowShareModal(true);
    }
  }

  function copyText(key: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/f/${initialForm.accountSlug}/${slug}`
      : `/f/${initialForm.accountSlug}/${slug}`;
  const iframeSnippet = `<iframe src="${publicUrl}" width="100%" height="680" frameborder="0" style="border:0;border-radius:12px;"></iframe>`;

  return (
    <div className="h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Top Toolbar */}
      <header className="tws-app-header h-14 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 flex items-center justify-between gap-4 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.08)] dark:shadow-[0_1px_14px_-4px_rgba(0,0,0,0.5)] z-20">
        <div className="flex items-center gap-3 min-w-0">
          <PendingLink
            href="/dashboard/forms"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Forms</span>
          </PendingLink>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              markDirty();
            }}
            className="text-sm font-bold text-slate-900 dark:text-slate-100 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-800 rounded-md px-2 py-1 focus:outline-none min-w-[180px]"
          />
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              status === "PUBLISHED"
                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
            }`}
          >
            {status}
          </span>
          {dirty ? (
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">Unsaved changes</span>
          ) : savedAt ? (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">Saved at {savedAt}</span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`rounded-md px-2.5 py-1 font-medium ${
                mode === "edit"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Builder
            </button>
            <button
              type="button"
              onClick={() => setMode("desktop")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                mode === "desktop"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setMode("mobile")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                mode === "mobile"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile
            </button>
          </div>

          <ThemeToggle className="p-1.5" />

          <PendingLink
            href={`/dashboard/forms/${initialForm.id}/submissions`}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs transition"
          >
            <Inbox className="h-3.5 w-3.5" />
            <span>Responses</span>
          </PendingLink>

          <button
            type="button"
            onClick={() => setShowCrmModal(true)}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 shadow-2xs transition"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Connect to CRM</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void saveForm()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? "Saving..." : "Save"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublishAndShare()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm hover:shadow transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
            {status === "PUBLISHED" ? "Update & Share" : "Publish"}
          </button>
        </div>
      </header>

      {error ? (
        <div className="bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-800 px-4 py-2 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {/* 3-Panel Body */}
      <div className="flex-1 flex min-h-0">
        {/* Left Panel: Block Palette */}
        <aside className="tws-app-sidebar w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto p-3.5 space-y-4">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Add Blocks
            </h2>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Click or drag onto the canvas
            </p>
          </div>

          {groupedCatalog.map(([groupName, items]) => (
            <div key={groupName} className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                {groupName}
              </p>
              <div className="space-y-1">
                {items.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    draggable
                    onDragStart={() => {
                      setDraggedNewType(item.type);
                      setDraggedIndex(null);
                    }}
                    onDragEnd={() => setDraggedNewType(null)}
                    onClick={() => appendBlock(item.type)}
                    className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/70 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/50 hover:border-indigo-200 dark:hover:border-indigo-700 px-2.5 py-2 transition flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </aside>

        {/* Center Panel: Canvas or Live Preview */}
        <main
          className="flex-1 overflow-y-auto p-6 sm:p-8"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (draggedNewType) {
              appendBlock(draggedNewType);
              setDraggedNewType(null);
            }
          }}
        >
          {mode === "edit" ? (
            <div className="max-w-2xl mx-auto space-y-3 pb-16">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden tws-elevated-card">
                <div className="h-2 w-full" style={{ backgroundColor: theme.primaryColor }} />
                <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase">
                      Form Canvas (Block Editor)
                    </p>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Form Layout Mode"
                      value={settings.layoutMode ?? "one_by_one"}
                      onChange={(e) => {
                        setSettings({
                          ...settings,
                          layoutMode: e.target.value as "one_by_one" | "classic",
                        });
                        markDirty();
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <option value="one_by_one">1 Question / Card</option>
                      <option value="classic">Classic Scroll</option>
                    </select>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {blocks.length} blocks
                    </span>
                  </div>
                </div>

                <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-indigo-50/70 dark:bg-indigo-950/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-indigo-900 dark:text-indigo-200">
                    {(settings.layoutMode ?? "one_by_one") === "one_by_one"
                      ? "1 Question / Card (Segmented) active — check original preview on Desktop or Mobile:"
                      : "Classic Scroll layout active — check original preview on Desktop or Mobile:"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMode("desktop")}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("mobile")}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Mobile
                    </button>
                  </div>
                </div>
              </div>

              {blocks.map((block, index) => {
                const isSelected = block.clientId === selectedClientId;
                return (
                  <div
                    key={block.clientId}
                    draggable
                    onDragStart={() => {
                      setDraggedIndex(index);
                      setDraggedNewType(null);
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedNewType) {
                        appendBlock(draggedNewType, index);
                        setDraggedNewType(null);
                      } else if (draggedIndex !== null) {
                        moveBlock(draggedIndex, index);
                        setDraggedIndex(null);
                      }
                    }}
                    onClick={() => setSelectedClientId(block.clientId)}
                    className={`group rounded-2xl border bg-white dark:bg-slate-900 p-4 transition-all cursor-pointer ${
                      isSelected
                        ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-md shadow-indigo-500/10 dark:shadow-indigo-950/50"
                        : "border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="pt-1 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 cursor-grab">
                        <GripVertical className="h-4 w-4" />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {block.type}
                          </span>
                          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveBlock(index, index - 1);
                              }}
                              disabled={index === 0}
                              className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-25"
                              title="Move up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveBlock(index, index + 1);
                              }}
                              disabled={index === blocks.length - 1}
                              className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-25"
                              title="Move down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateBlock(index);
                              }}
                              className="p-1 text-slate-400 hover:text-indigo-600"
                              title="Duplicate block"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteBlock(index);
                              }}
                              className="p-1 text-slate-400 hover:text-red-600"
                              title="Delete block"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {block.type === "DIVIDER" ? (
                          <hr className="border-slate-200 dark:border-slate-700 my-2" />
                        ) : block.type === "PAGE_BREAK" ? (
                          <div className="rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-dashed border-indigo-200 dark:border-indigo-800 px-3 py-1.5 text-center text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            --- Page Break (Next Step) ---
                          </div>
                        ) : (
                          <>
                            <input
                              value={block.label}
                              onChange={(e) =>
                                updateBlock({ ...block, label: e.target.value })
                              }
                              className={`w-full bg-transparent focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800 rounded px-1 -mx-1 ${
                                block.type === "HEADING"
                                  ? "text-base font-bold text-slate-900 dark:text-slate-100"
                                  : "text-sm font-semibold text-slate-800 dark:text-slate-100"
                              }`}
                            />
                            {block.description || isSelected ? (
                              <input
                                value={block.description}
                                placeholder="Add optional description..."
                                onChange={(e) =>
                                  updateBlock({ ...block, description: e.target.value })
                                }
                                className="w-full bg-transparent text-xs text-slate-500 dark:text-slate-400 focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800 rounded px-1 -mx-1"
                              />
                            ) : null}
                            {block.optionsJson.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {block.optionsJson.map((opt) => (
                                  <span
                                    key={opt.id}
                                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                                  >
                                    {opt.label}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-w-3xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Live Preview ({mode === "desktop" ? "Desktop" : "Mobile"})
                  </span>
                  <select
                    aria-label="Preview Layout Mode"
                    value={settings.layoutMode ?? "one_by_one"}
                    onChange={(e) => {
                      setSettings({
                        ...settings,
                        layoutMode: e.target.value as "one_by_one" | "classic",
                      });
                      markDirty();
                    }}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-medium text-slate-700 dark:text-slate-200"
                  >
                    <option value="one_by_one">1 Question / Card</option>
                    <option value="classic">Classic Scroll</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMode("desktop")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium border ${
                      mode === "desktop"
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("mobile")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium border ${
                      mode === "mobile"
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Mobile
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("edit")}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Back to Blocks
                  </button>
                </div>
              </div>

              <FormPreviewRenderer
                title={title}
                theme={theme}
                settings={settings}
                blocks={blocks}
                viewport={mode}
              />
            </div>
          )}
        </main>

        {/* Right Panel: Properties & Design */}
        <BlockInspectorPanel
          selectedBlock={selectedBlock}
          allBlocks={blocks}
          onChangeBlock={updateBlock}
          slug={slug}
          onChangeSlug={(nextSlug) => {
            setSlug(nextSlug);
            markDirty();
          }}
          theme={theme}
          onChangeTheme={(nextTheme) => {
            setTheme(nextTheme);
            markDirty();
          }}
          settings={settings}
          onChangeSettings={(nextSettings) => {
            setSettings(nextSettings);
            markDirty();
          }}
          onPreviewViewport={(viewport) => setMode(viewport)}
        />
      </div>

      {/* Share & Embed Modal */}
      {showShareModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-emerald-600" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Form Published!
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Share this public link or embed it on your website.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Public Form URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={publicUrl}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => copyText("url", publicUrl)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  {copiedKey === "url" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "url" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Embed HTML Snippet
              </label>
              <textarea
                readOnly
                rows={3}
                value={iframeSnippet}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 p-2.5 text-xs font-mono"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => copyText("embed", iframeSnippet)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copiedKey === "embed" ? "Copied Embed Code" : "Copy Embed Code"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConnectCrmModal
        open={showCrmModal}
        formId={initialForm.id}
        formTitle={title}
        onClose={() => setShowCrmModal(false)}
      />
    </div>
  );
}
