"use client";

import { Download, ExternalLink, Search, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export interface SubmissionAnswerItem {
  id: string;
  blockId: string | null;
  blockLabelSnapshot: string;
  blockTypeSnapshot: string;
  valueText: string | null;
  fileUrl: string | null;
}

export interface SubmissionRowItem {
  id: string;
  formId: string;
  respondentEmail: string | null;
  totalScore: number | null;
  submittedAt: string;
  form: { id: string; title: string; slug: string };
  answers: SubmissionAnswerItem[];
}

export interface SubmissionFormOption {
  id: string;
  title: string;
  slug: string;
}

interface SubmissionsConsoleProps {
  initialResponses: SubmissionRowItem[];
  forms: SubmissionFormOption[];
  lockedFormId?: string;
}

export function SubmissionsConsoleClient({
  initialResponses,
  forms,
  lockedFormId,
}: SubmissionsConsoleProps) {
  const router = useRouter();
  const [responses, setResponses] = useState<SubmissionRowItem[]>(initialResponses);
  const [selectedFormId, setSelectedFormId] = useState(lockedFormId ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeResponse, setActiveResponse] = useState<SubmissionRowItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function applyFilters(nextFormId = selectedFormId) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextFormId) params.set("formId", nextFormId);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const res = await fetch(`/api/dashboard/submissions?${params.toString()}`);
      const data = (await res.json()) as { error?: string; responses?: SubmissionRowItem[] };
      if (!res.ok) {
        setError(data.error ?? "Unable to filter submissions.");
        return;
      }
      setResponses(data.responses ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(responseId: string) {
    setDeletingId(responseId);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/submissions/${responseId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to delete submission.");
        return;
      }
      setResponses((prev) => prev.filter((r) => r.id !== responseId));
      if (activeResponse?.id === responseId) {
        setActiveResponse(null);
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  function handleExportCsv() {
    const targetId = selectedFormId || (forms.length === 1 ? forms[0]?.id : "");
    if (!targetId) {
      setError("Select a specific form to export its columns as CSV.");
      return;
    }
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);

    const link = document.createElement("a");
    link.href = `/api/dashboard/forms/${targetId}/export?${params.toString()}`;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Submissions &amp; Responses</h2>
          <p className="text-sm text-slate-500">
            Search, inspect individual answers, download attachments, and export to CSV.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        {!lockedFormId ? (
          <div>
            <label className="block text-[11px] font-medium text-slate-600">Form</label>
            <select
              value={selectedFormId}
              onChange={(e) => {
                setSelectedFormId(e.target.value);
                void applyFilters(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">All Forms</option>
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className={lockedFormId ? "md:col-span-2" : ""}>
          <label className="block text-[11px] font-medium text-slate-600">Search Answers / Email</label>
          <div className="relative mt-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void applyFilters();
              }}
              placeholder="Search text or email..."
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void applyFilters()}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            {loading ? "Filtering..." : "Apply Filters"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      ) : null}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        {responses.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No submissions match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Form</th>
                  <th className="px-4 py-3">Respondent</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {responses.map((resp) => (
                  <tr
                    key={resp.id}
                    onClick={() => setActiveResponse(resp)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{resp.form.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {resp.respondentEmail || "Anonymous"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-md truncate">
                      {resp.answers
                        .slice(0, 3)
                        .map((a) => `${a.blockLabelSnapshot}: ${a.valueText ?? "—"}`)
                        .join(" | ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {resp.totalScore !== null ? (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                          {resp.totalScore}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-500">
                      {resp.submittedAt.slice(0, 16).replace("T", " ")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveResponse(resp);
                        }}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Response Detail Slide-Over Drawer */}
      {activeResponse ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-indigo-600">
                  {activeResponse.form.title}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {activeResponse.respondentEmail || "Form Submission"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveResponse(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 rounded-lg px-3.5 py-2.5 border border-slate-100">
                <span>
                  Submitted:{" "}
                  <strong className="text-slate-700 font-mono">
                    {activeResponse.submittedAt.slice(0, 19).replace("T", " ")}
                  </strong>
                </span>
                {activeResponse.totalScore !== null ? (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
                    Score: {activeResponse.totalScore}
                  </span>
                ) : null}
              </div>

              <div className="space-y-3">
                {activeResponse.answers.map((ans) => (
                  <div
                    key={ans.id}
                    className="rounded-xl border border-slate-200 p-3.5 space-y-1"
                  >
                    <p className="text-xs font-semibold text-slate-500">
                      {ans.blockLabelSnapshot}
                    </p>
                    {ans.fileUrl ? (
                      <a
                        href={ans.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {ans.valueText || "Download attachment"}
                      </a>
                    ) : (
                      <p className="text-sm text-slate-900 whitespace-pre-wrap">
                        {ans.valueText || "—"}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                disabled={deletingId === activeResponse.id}
                onClick={() => void handleDelete(activeResponse.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingId === activeResponse.id ? "Deleting..." : "Delete Response"}
              </button>
              <button
                type="button"
                onClick={() => setActiveResponse(null)}
                className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
