"use client";

import { CheckCircle2, FileCheck2, Star, UploadCloud } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type {
  FormBlockOption,
  FormBlockType,
  FormBlockValidation,
  FormSettingsConfig,
  FormThemeConfig,
} from "@/types/forms";

export interface PublicFormBlock {
  id: string;
  pageIndex: number;
  sortOrder: number;
  type: FormBlockType;
  label: string;
  description: string | null;
  placeholder: string | null;
  required: boolean;
  defaultValue: string | null;
  optionsJson: FormBlockOption[];
  validationJson: FormBlockValidation;
}

interface PublicFormRunnerProps {
  formId: string;
  accountSlug: string;
  formSlug: string;
  title: string;
  theme: FormThemeConfig;
  settings: FormSettingsConfig;
  blocks: PublicFormBlock[];
  footerBrandText: string | null;
}

export function PublicFormRunner({
  formId,
  accountSlug,
  formSlug,
  title,
  theme,
  settings,
  blocks,
  footerBrandText,
}: PublicFormRunnerProps) {
  const initialDefaults = useMemo(() => {
    const map: Record<string, unknown> = {};
    for (const block of blocks) {
      if (block.defaultValue) {
        map[block.id] = block.defaultValue;
      }
    }
    return map;
  }, [blocks]);

  const [answers, setAnswers] = useState<Record<string, unknown>>(initialDefaults);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [doneState, setDoneState] = useState<{
    thankYouTitle: string;
    thankYouMessage: string;
    totalScore: number | null;
  } | null>(null);

  const pages = useMemo(() => {
    const grouped: PublicFormBlock[][] = [[]];
    for (const block of blocks) {
      if (block.type === "PAGE_BREAK") {
        grouped.push([]);
      } else {
        grouped[grouped.length - 1].push(block);
      }
    }
    const nonEmpty = grouped.filter((p) => p.length > 0);
    return nonEmpty.length > 0 ? nonEmpty : [[]];
  }, [blocks]);

  const safePageIdx = Math.min(pageIdx, pages.length - 1);
  const currentBlocks = pages[safePageIdx] ?? [];
  const isLastPage = safePageIdx === pages.length - 1;

  const fontClass =
    theme.fontFamily === "serif"
      ? "font-serif"
      : theme.fontFamily === "mono"
        ? "font-mono"
        : "font-sans";
  const radiusClass =
    theme.borderRadius === "sm"
      ? "rounded-lg"
      : theme.borderRadius === "md"
        ? "rounded-xl"
        : "rounded-2xl";

  function setAnswer(blockId: string, val: unknown) {
    setAnswers((prev) => ({ ...prev, [blockId]: val }));
    setFieldErrors((prev) => {
      if (!prev[blockId]) return prev;
      const next = { ...prev };
      delete next[blockId];
      return next;
    });
  }

  function toggleCheckbox(blockId: string, optionValue: string) {
    const current = Array.isArray(answers[blockId])
      ? (answers[blockId] as string[])
      : [];
    const next = current.includes(optionValue)
      ? current.filter((v) => v !== optionValue)
      : [...current, optionValue];
    setAnswer(blockId, next);
  }

  async function handleFileUpload(blockId: string, file: File | null) {
    if (!file) return;
    setUploadingId(blockId);
    setGlobalError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("formId", formId);
      fd.append("blockId", blockId);

      const res = await fetch("/api/public/uploads", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        error?: string;
        fileUrl?: string;
        fileName?: string;
      };
      if (!res.ok || !data.fileUrl) {
        setFieldErrors((prev) => ({
          ...prev,
          [blockId]: data.error ?? "Upload failed.",
        }));
        return;
      }

      setAnswer(blockId, { url: data.fileUrl, name: data.fileName ?? file.name });
    } catch {
      setFieldErrors((prev) => ({ ...prev, [blockId]: "Network error uploading file." }));
    } finally {
      setUploadingId(null);
    }
  }

  function validateCurrentPage(): boolean {
    const errors: Record<string, string> = {};
    for (const block of currentBlocks) {
      if (!block.required) continue;
      const val = answers[block.id];
      if (block.type === "CHECKBOXES") {
        if (!Array.isArray(val) || val.length === 0) {
          errors[block.id] = "Please select at least one option.";
        }
      } else if (block.type === "FILE_UPLOAD") {
        const obj = val && typeof val === "object" ? (val as { url?: string }) : null;
        if (!obj?.url && typeof val !== "string") {
          errors[block.id] = "Please upload a required file.";
        }
      } else if (val === undefined || val === null || String(val).trim() === "") {
        errors[block.id] = "This field is required.";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errors }));
      return false;
    }
    return true;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validateCurrentPage()) return;

    if (!isLastPage) {
      setPageIdx((p) => Math.min(pages.length - 1, p + 1));
      return;
    }

    setSubmitting(true);
    setGlobalError(null);
    try {
      const res = await fetch(`/api/public/forms/${accountSlug}/${formSlug}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });

      const data = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        afterSubmitAction?: "thank_you" | "redirect";
        thankYouTitle?: string;
        thankYouMessage?: string;
        redirectUrl?: string | null;
        totalScore?: number | null;
      };

      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setGlobalError(data.error ?? "Please review the highlighted fields.");
        return;
      }

      if (
        data.afterSubmitAction === "redirect" &&
        data.redirectUrl &&
        (data.redirectUrl.startsWith("https://") || data.redirectUrl.startsWith("http://"))
      ) {
        window.location.href = data.redirectUrl;
        return;
      }

      setDoneState({
        thankYouTitle: data.thankYouTitle ?? settings.thankYouTitle ?? "Thank you!",
        thankYouMessage:
          data.thankYouMessage ?? settings.thankYouMessage ?? "Your response has been recorded.",
        totalScore: data.totalScore ?? null,
      });
    } catch {
      setGlobalError("Network error submitting form. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={`min-h-screen py-10 px-4 flex flex-col items-center justify-between ${fontClass}`}
      style={{ backgroundColor: theme.backgroundColor, color: theme.textColor }}
    >
      <div className="w-full max-w-2xl my-auto">
        <div
          className={`${radiusClass} border border-slate-200/80 shadow-sm overflow-hidden`}
          style={{ backgroundColor: theme.cardColor }}
        >
          {theme.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={theme.coverImageUrl}
              alt={title}
              className="w-full h-40 object-cover"
            />
          ) : (
            <div className="h-2 w-full" style={{ backgroundColor: theme.primaryColor }} />
          )}

          <div className="p-6 sm:p-10 space-y-6">
            {theme.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={theme.logoUrl} alt={title} className="h-10 w-auto object-contain" />
            ) : null}

            {doneState ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2
                  className="mx-auto h-12 w-12"
                  style={{ color: theme.primaryColor }}
                />
                <h1 className="text-2xl font-bold">{doneState.thankYouTitle}</h1>
                <p className="text-sm opacity-75 max-w-md mx-auto">
                  {doneState.thankYouMessage}
                </p>
                {doneState.totalScore !== null ? (
                  <p className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    Recorded Score: {doneState.totalScore}
                  </p>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {pages.length > 1 ? (
                  <div className="flex items-center justify-between text-xs opacity-65">
                    <span>
                      Step {safePageIdx + 1} of {pages.length}
                    </span>
                    <div className="w-36 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${((safePageIdx + 1) / pages.length) * 100}%`,
                          backgroundColor: theme.primaryColor,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                {globalError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    {globalError}
                  </div>
                ) : null}

                {currentBlocks.map((block) => {
                  if (block.type === "HEADING") {
                    return (
                      <div key={block.id} className="space-y-1">
                        <h1 className="text-2xl font-bold">{block.label}</h1>
                        {block.description ? (
                          <p className="text-sm opacity-75">{block.description}</p>
                        ) : null}
                      </div>
                    );
                  }
                  if (block.type === "PARAGRAPH") {
                    return (
                      <p key={block.id} className="text-sm opacity-80 leading-relaxed">
                        {block.label}
                      </p>
                    );
                  }
                  if (block.type === "DIVIDER") {
                    return <hr key={block.id} className="border-slate-200" />;
                  }
                  if (block.type === "MEDIA") {
                    return (
                      <div key={block.id} className="rounded-xl overflow-hidden border border-slate-200">
                        {block.placeholder?.startsWith("http") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={block.placeholder}
                            alt={block.label}
                            className="w-full max-h-64 object-cover"
                          />
                        ) : (
                          <div className="p-4 text-xs text-slate-500 bg-slate-50">{block.label}</div>
                        )}
                      </div>
                    );
                  }

                  const err = fieldErrors[block.id];
                  const val = answers[block.id];

                  return (
                    <div key={block.id} className="space-y-1.5">
                      <label className="block text-sm font-medium">
                        {block.label}
                        {block.required ? <span className="text-red-500 ml-1">*</span> : null}
                      </label>
                      {block.description ? (
                        <p className="text-xs opacity-70">{block.description}</p>
                      ) : null}

                      {block.type === "LONG_TEXT" ? (
                        <textarea
                          rows={4}
                          value={String(val ?? "")}
                          onChange={(e) => setAnswer(block.id, e.target.value)}
                          placeholder={block.placeholder ?? ""}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      ) : block.type === "MULTIPLE_CHOICE" ? (
                        <div className="space-y-2 pt-1">
                          {block.optionsJson.map((opt) => (
                            <label
                              key={opt.id}
                              className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50"
                            >
                              <input
                                type="radio"
                                name={block.id}
                                checked={val === opt.value}
                                onChange={() => setAnswer(block.id, opt.value)}
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      ) : block.type === "CHECKBOXES" ? (
                        <div className="space-y-2 pt-1">
                          {block.optionsJson.map((opt) => {
                            const selected = Array.isArray(val) && val.includes(opt.value);
                            return (
                              <label
                                key={opt.id}
                                className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50"
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleCheckbox(block.id, opt.value)}
                                />
                                <span>{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : block.type === "DROPDOWN" ? (
                        <select
                          value={String(val ?? "")}
                          onChange={(e) => setAnswer(block.id, e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                        >
                          <option value="">Select an option...</option>
                          {block.optionsJson.map((opt) => (
                            <option key={opt.id} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : block.type === "RATING" ? (
                        <div className="flex items-center gap-1.5 pt-1">
                          {Array.from(
                            { length: block.validationJson.max ?? 5 },
                            (_, idx) => idx + 1
                          ).map((n) => {
                            const active = Number(val ?? 0) >= n;
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setAnswer(block.id, n)}
                                className="p-1"
                              >
                                <Star
                                  className={`h-7 w-7 ${
                                    active ? "fill-amber-400 text-amber-400" : "text-slate-300"
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                      ) : block.type === "SCALE" ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {Array.from(
                            {
                              length:
                                (block.validationJson.max ?? 10) -
                                (block.validationJson.min ?? 1) +
                                1,
                            },
                            (_, idx) => (block.validationJson.min ?? 1) + idx
                          ).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setAnswer(block.id, n)}
                              className={`h-9 w-9 rounded-lg border text-xs font-semibold ${
                                Number(val) === n
                                  ? "text-white border-transparent"
                                  : "border-slate-200 bg-white text-slate-700"
                              }`}
                              style={
                                Number(val) === n
                                  ? { backgroundColor: theme.primaryColor }
                                  : undefined
                              }
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      ) : block.type === "FILE_UPLOAD" ? (
                        <label className="rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 p-4 text-center text-xs text-slate-600 flex flex-col items-center gap-1.5 cursor-pointer transition">
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) =>
                              void handleFileUpload(block.id, e.target.files?.[0] ?? null)
                            }
                          />
                          {uploadingId === block.id ? (
                            <span>Uploading file...</span>
                          ) : val && typeof val === "object" ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <FileCheck2 className="h-4 w-4" />
                              {(val as { name?: string }).name ?? "File uploaded"}
                            </span>
                          ) : (
                            <>
                              <UploadCloud className="h-5 w-5 text-slate-400" />
                              <span>
                                Click to choose file (max {block.validationJson.maxFileSizeMb ?? 10}
                                MB)
                              </span>
                            </>
                          )}
                        </label>
                      ) : (
                        <input
                          type={
                            block.type === "EMAIL"
                              ? "email"
                              : block.type === "PHONE"
                                ? "tel"
                                : block.type === "DATE_TIME"
                                  ? "datetime-local"
                                  : "text"
                          }
                          value={String(val ?? "")}
                          onChange={(e) => setAnswer(block.id, e.target.value)}
                          placeholder={block.placeholder ?? ""}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      )}

                      {err ? <p className="text-xs font-medium text-red-600">{err}</p> : null}
                    </div>
                  );
                })}

                <div className="flex items-center justify-between pt-3">
                  {safePageIdx > 0 ? (
                    <button
                      type="button"
                      onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                      className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium"
                    >
                      Back
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    disabled={submitting || uploadingId !== null}
                    className="rounded-lg px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    {submitting
                      ? "Submitting..."
                      : isLastPage
                        ? settings.submitLabel || "Submit"
                        : "Continue"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {footerBrandText ? (
        <footer className="mt-8 text-center text-xs opacity-50">{footerBrandText}</footer>
      ) : null}
    </div>
  );
}

