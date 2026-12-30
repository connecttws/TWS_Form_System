"use client";

import { Copy, ExternalLink, FileEdit, LayoutTemplate, Link2, Loader2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ConnectCrmModal } from "@/components/dashboard/ConnectCrmModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PendingLink } from "@/components/ui/NavigationProgress";
import { useToast } from "@/components/ui/ToastProvider";

export interface CustomerFormRow {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  viewCount: number;
  submissionCount: number;
  updatedAt: string;
  account: { slug: string };
  template: { id: string; title: string; category: string } | null;
  _count: { blocks: number; responses: number };
}

export function MyFormsManager({ initialForms }: { initialForms: CustomerFormRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [forms, setForms] = useState<CustomerFormRow[]>(initialForms);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED">("ALL");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomerFormRow | null>(null);
  const [crmTarget, setCrmTarget] = useState<CustomerFormRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reloadForms() {
    const res = await fetch("/api/dashboard/forms");
    if (res.ok) {
      const data = (await res.json()) as { forms: CustomerFormRow[] };
      setForms(data.forms);
    }
  }

  async function handleCreateBlank(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/dashboard/forms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description: description.trim() || undefined }),
      });
      const data = (await res.json()) as { error?: string; form?: { id: string } };
      if (!res.ok || !data.form) {
        setError(data.error ?? "Failed to create form.");
        return;
      }
      setTitle("");
      setDescription("");
      setShowCreate(false);
      toast.success("Form created — opening Builder...");
      router.push(`/dashboard/forms/${data.form.id}/builder`);
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleTogglePublish(form: CustomerFormRow) {
    setBusyId(form.id);
    setError(null);
    try {
      const nextStatus = form.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
      const res = await fetch(`/api/dashboard/forms/${form.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to update form status.";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success(
        nextStatus === "PUBLISHED" ? `"${form.title}" is now published.` : `"${form.title}" moved to Draft.`
      );
      await reloadForms();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(form: CustomerFormRow) {
    setBusyId(form.id);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/forms/${form.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Failed to delete form.";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success(`"${form.title}" deleted.`);
      setDeleteTarget(null);
      await reloadForms();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  function handleCopyPublicLink(form: CustomerFormRow) {
    const url = `${window.location.origin}/f/${form.account.slug}/${form.slug}`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(form.id);
    toast.info("Public form link copied to clipboard.");
    setTimeout(() => setCopiedId(null), 2000);
  }

  const visibleForms = forms.filter((f) => statusFilter === "ALL" || f.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">My Forms</h2>
          <p className="text-sm text-slate-500">
            Manage your forms, launch the builder, publish public links, or track responses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PendingLink
            href="/dashboard/templates"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-xs transition"
          >
            <LayoutTemplate className="h-4 w-4 text-indigo-600" />
            <span>Choose Template</span>
          </PendingLink>
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm hover:shadow transition"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Blank Form"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              statusFilter === status
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form
          onSubmit={handleCreateBlank}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">Start a Blank Form</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Form Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Customer Intake Survey"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Description (Optional)
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary shown at top of form"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {creating ? "Creating..." : "Create & Open Builder"}
            </button>
          </div>
        </form>
      ) : null}

      {visibleForms.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700">No forms match this filter yet.</p>
          <Link
            href="/dashboard/templates"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <LayoutTemplate className="h-4 w-4" />
            Browse 12 Ready-Made Templates
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleForms.map((form) => {
            const isBusy = busyId === form.id;
            return (
              <div
                key={form.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs tws-card-interactive flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{form.title}</h3>
                      <p className="text-xs font-mono text-slate-500">
                        /f/{form.account.slug}/{form.slug}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        form.status === "PUBLISHED"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {form.status}
                    </span>
                  </div>

                  {form.description ? (
                    <p className="mt-2 text-xs text-slate-600 line-clamp-2">{form.description}</p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>{form._count.blocks} blocks</span>
                    <span>&bull; {form.viewCount} views</span>
                    <span>&bull; {form.submissionCount} responses</span>
                    {form.template ? <span>&bull; From: {form.template.title}</span> : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <PendingLink
                      href={`/dashboard/forms/${form.id}/builder`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shadow-2xs"
                    >
                      <FileEdit className="h-3.5 w-3.5" />
                      <span>Builder</span>
                    </PendingLink>
                    <PendingLink
                      href={`/dashboard/forms/${form.id}/submissions`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span>Responses ({form.submissionCount})</span>
                    </PendingLink>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleTogglePublish(form)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                      {form.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCrmTarget(form)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Connect with CRM</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyPublicLink(form)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedId === form.id ? "Copied" : "Copy Link"}
                    </button>
                    {form.status === "PUBLISHED" ? (
                      <Link
                        href={`/f/${form.account.slug}/${form.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(form)}
                      title="Delete form"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => (deleteTarget ? handleDelete(deleteTarget) : undefined)}
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This permanently deletes the form, its question blocks, and all collected responses. This action cannot be undone."
        confirmLabel="Delete Form"
      />

      <ConnectCrmModal
        open={Boolean(crmTarget)}
        formId={crmTarget?.id ?? null}
        formTitle={crmTarget?.title}
        onClose={() => setCrmTarget(null)}
      />
    </div>
  );
}
