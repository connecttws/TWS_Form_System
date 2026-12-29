"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, FileCheck2, Loader2, Star, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SegmentedChunkProgress } from "@/components/public/SegmentedChunkProgress";
import { TwsLogo } from "@/components/TwsLogo";
import {
  buildSegmentedStates,
  isInputQuestionBlock,
  isInstantAdvanceBlock,
} from "@/lib/card-flow";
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
  showTwsLogoFooter?: boolean;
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
  showTwsLogoFooter = false,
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
  const [cardIdx, setCardIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [externalLeadId, setExternalLeadId] = useState<string | null>(null);
  const [respondentEmailHint, setRespondentEmailHint] = useState<string | null>(null);
  const [respondentPhoneHint, setRespondentPhoneHint] = useState<string | null>(null);
  const [respondentNameHint, setRespondentNameHint] = useState<string | null>(null);
  const [doneState, setDoneState] = useState<{
    thankYouTitle: string;
    thankYouMessage: string;
    totalScore: number | null;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    function applyContextParams(sp: URLSearchParams) {
      const lid = sp.get("lead_id") || sp.get("leadId") || sp.get("crm_lead_id");
      const qEmail = sp.get("email") || sp.get("respondent_email");
      const qPhone =
        sp.get("phone") || sp.get("whatsapp") || sp.get("mobile") || sp.get("respondent_phone");
      const qName = sp.get("name") || sp.get("full_name") || sp.get("respondent_name");

      if (lid?.trim()) setExternalLeadId((prev) => prev ?? lid.trim().slice(0, 128));
      if (qEmail?.trim()) setRespondentEmailHint((prev) => prev ?? qEmail.trim().slice(0, 320));
      if (qPhone?.trim()) setRespondentPhoneHint((prev) => prev ?? qPhone.trim().slice(0, 64));
      if (qName?.trim()) setRespondentNameHint((prev) => prev ?? qName.trim().slice(0, 160));

      if (qEmail?.trim() || qPhone?.trim() || qName?.trim()) {
        setAnswers((prev) => {
          const next = { ...prev };
          for (const b of blocks) {
            if (b.type === "EMAIL" && qEmail?.trim() && !next[b.id]) next[b.id] = qEmail.trim();
            if (b.type === "PHONE" && qPhone?.trim() && !next[b.id]) next[b.id] = qPhone.trim();
            if (
              b.type === "SHORT_TEXT" &&
              qName?.trim() &&
              !next[b.id] &&
              /name/i.test(b.label)
            ) {
              next[b.id] = qName.trim();
            }
          }
          return next;
        });
      }
    }

    applyContextParams(new URLSearchParams(window.location.search));

    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.search) applyContextParams(refUrl.searchParams);
      } catch {
        // Ignore invalid referrer URL
      }
    }

    function handleMessage(event: MessageEvent) {
      const payload = event.data;
      if (!payload || typeof payload !== "object") return;
      const msg = payload as Record<string, unknown>;
      if (msg.type !== "TWS_FORM_CONTEXT") return;
      const sp = new URLSearchParams();
      if (typeof msg.leadId === "string") sp.set("leadId", msg.leadId);
      if (typeof msg.lead_id === "string") sp.set("lead_id", msg.lead_id);
      if (typeof msg.email === "string") sp.set("email", msg.email);
      if (typeof msg.phone === "string") sp.set("phone", msg.phone);
      if (typeof msg.whatsapp === "string") sp.set("whatsapp", msg.whatsapp);
      if (typeof msg.name === "string") sp.set("name", msg.name);
      applyContextParams(sp);
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [blocks]);

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isCardMode = (settings.layoutMode ?? "one_by_one") === "one_by_one";
  const autoAdvance = settings.autoAdvance !== false;
  const requireConsent = Boolean(settings.showConsentCheckbox);
  const showReportAbuse = settings.showReportAbuse !== false;
  const consentPrivacyHref =
    settings.privacyPolicyUrl &&
    (settings.privacyPolicyUrl.startsWith("https://") ||
      settings.privacyPolicyUrl.startsWith("http://"))
      ? settings.privacyPolicyUrl
      : "/privacy";

  const questionBlocks = useMemo(
    () => blocks.filter((b) => isInputQuestionBlock(b.type)),
    [blocks]
  );

  const headerIntro = useMemo(
    () => blocks.find((b) => b.type === "HEADING") ?? null,
    [blocks]
  );

  const chunkStates = useMemo(
    () => buildSegmentedStates(questionBlocks, (b) => answers[b.id]),
    [questionBlocks, answers]
  );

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

  const safeCardIdx = Math.min(cardIdx, Math.max(0, questionBlocks.length - 1));
  const currentCardBlock = questionBlocks[safeCardIdx] ?? null;
  const isLastCard = safeCardIdx >= questionBlocks.length - 1;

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

  function clearError(blockId: string) {
    setFieldErrors((prev) => {
      if (!prev[blockId]) return prev;
      const next = { ...prev };
      delete next[blockId];
      return next;
    });
  }

  function validateSingleBlock(block: PublicFormBlock, val: unknown): string | null {
    if (block.type === "CHECKBOXES") {
      if (block.required && (!Array.isArray(val) || val.length === 0)) {
        return "Please select at least one option.";
      }
      return null;
    }
    if (block.type === "FILE_UPLOAD") {
      const obj = val && typeof val === "object" ? (val as { url?: string }) : null;
      if (block.required && !obj?.url && typeof val !== "string") {
        return "Please upload a required file.";
      }
      return null;
    }
    const str = val === undefined || val === null ? "" : String(val).trim();
    if (block.required && !str) {
      return "This field is required.";
    }
    if (str && block.type === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
      return "Please enter a valid email address.";
    }
    if (
      str &&
      (block.type === "SHORT_TEXT" || block.type === "LONG_TEXT") &&
      typeof block.validationJson?.minLength === "number" &&
      str.length < block.validationJson.minLength
    ) {
      return `Must be at least ${block.validationJson.minLength} characters.`;
    }
    return null;
  }

  async function submitFormAnswers(finalAnswers: Record<string, unknown>) {
    if (submitting) return;
    if (requireConsent && !consentAccepted) {
      setGlobalError("Please agree to the privacy and data processing notice before submitting.");
      return;
    }
    setSubmitting(true);
    setGlobalError(null);
    try {
      const res = await fetch(`/api/public/forms/${accountSlug}/${formSlug}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: finalAnswers,
          ...(requireConsent ? { consentAccepted: true } : {}),
          ...(externalLeadId ? { externalLeadId } : {}),
          ...(respondentEmailHint ? { respondentEmail: respondentEmailHint } : {}),
          ...(respondentPhoneHint ? { respondentPhone: respondentPhoneHint } : {}),
          ...(respondentNameHint ? { respondentName: respondentNameHint } : {}),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        responseId?: string;
        afterSubmitAction?: "thank_you" | "redirect";
        thankYouTitle?: string;
        thankYouMessage?: string;
        redirectUrl?: string | null;
        totalScore?: number | null;
      };

      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setGlobalError(data.error ?? "Please review the highlighted fields.");
        if (isCardMode && data.fieldErrors) {
          const firstErrorIdx = questionBlocks.findIndex((b) => data.fieldErrors?.[b.id]);
          if (firstErrorIdx >= 0) setCardIdx(firstErrorIdx);
        }
        return;
      }

      // Notify parent landing page (if embedded inside an iframe) with captured submission details
      if (typeof window !== "undefined" && window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: "TWS_FORM_SUBMITTED",
            formId,
            formSlug,
            accountSlug,
            responseId: data.responseId ?? null,
            totalScore: data.totalScore ?? null,
            answers: finalAnswers,
            redirectUrl: data.redirectUrl ?? null,
          },
          "*"
        );
      }

      if (
        data.afterSubmitAction === "redirect" &&
        data.redirectUrl &&
        (data.redirectUrl.startsWith("https://") || data.redirectUrl.startsWith("http://"))
      ) {
        try {
          (window.top ?? window).location.assign(data.redirectUrl);
        } catch {
          window.location.assign(data.redirectUrl);
        }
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

  function advanceOrAutoSubmitCard(nextAnswers: Record<string, unknown>, block: PublicFormBlock) {
    const err = validateSingleBlock(block, nextAnswers[block.id]);
    if (err) {
      setFieldErrors((prev) => ({ ...prev, [block.id]: err }));
      return;
    }

    if (!isLastCard) {
      setCardIdx((idx) => Math.min(questionBlocks.length - 1, idx + 1));
    } else {
      void submitFormAnswers(nextAnswers);
    }
  }

  function setAnswer(block: PublicFormBlock, val: unknown, shouldAutoAdvance = false) {
    const nextAnswers = { ...answers, [block.id]: val };
    setAnswers(nextAnswers);
    clearError(block.id);

    if (isCardMode && autoAdvance && shouldAutoAdvance) {
      if (isLastCard && requireConsent && !consentAccepted) {
        return;
      }
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = setTimeout(() => {
        advanceOrAutoSubmitCard(nextAnswers, block);
      }, 220);
    }
  }

  function toggleCheckbox(block: PublicFormBlock, optionValue: string) {
    const current = Array.isArray(answers[block.id])
      ? (answers[block.id] as string[])
      : [];
    const next = current.includes(optionValue)
      ? current.filter((v) => v !== optionValue)
      : [...current, optionValue];
    setAnswer(block, next, false);
  }

  async function handleFileUpload(block: PublicFormBlock, file: File | null) {
    if (!file) return;
    setUploadingId(block.id);
    setGlobalError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("formId", formId);
      fd.append("blockId", block.id);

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
          [block.id]: data.error ?? "Upload failed.",
        }));
        return;
      }

      const fileAnswer = { url: data.fileUrl, name: data.fileName ?? file.name };
      setAnswer(block, fileAnswer, true);
    } catch {
      setFieldErrors((prev) => ({ ...prev, [block.id]: "Network error uploading file." }));
    } finally {
      setUploadingId(null);
    }
  }

  function validateCurrentPage(): boolean {
    const errors: Record<string, string> = {};
    for (const block of currentBlocks) {
      if (!isInputQuestionBlock(block.type)) continue;
      const err = validateSingleBlock(block, answers[block.id]);
      if (err) errors[block.id] = err;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errors }));
      return false;
    }
    return true;
  }

  async function handleClassicSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validateCurrentPage()) return;

    if (!isLastPage) {
      setPageIdx((p) => Math.min(pages.length - 1, p + 1));
      return;
    }

    if (requireConsent && !consentAccepted) {
      setGlobalError("Please agree to the privacy and data processing notice before submitting.");
      return;
    }

    await submitFormAnswers(answers);
  }

  function renderBlockInput(block: PublicFormBlock, singleCardMode: boolean) {
    const err = fieldErrors[block.id];
    const val = answers[block.id];
    const instant = singleCardMode && autoAdvance && isInstantAdvanceBlock(block.type);

    return (
      <div key={block.id} className="space-y-2">
        <label className={`block font-semibold ${singleCardMode ? "text-lg sm:text-xl" : "text-sm"}`}>
          {block.label}
          {block.required ? <span className="text-red-500 ml-1">*</span> : null}
        </label>
        {block.description ? (
          <p className={`${singleCardMode ? "text-sm" : "text-xs"} opacity-70`}>
            {block.description}
          </p>
        ) : null}

        {block.type === "LONG_TEXT" ? (
          <textarea
            rows={4}
            value={String(val ?? "")}
            onChange={(e) => setAnswer(block, e.target.value)}
            placeholder={block.placeholder ?? "Type your answer here..."}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        ) : block.type === "MULTIPLE_CHOICE" ? (
          <div className="space-y-2 pt-1">
            {block.optionsJson.map((opt) => {
              const selected = val === opt.value;
              return (
                <label
                  key={opt.id}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm cursor-pointer transition ${
                    selected
                      ? "border-transparent ring-2 bg-slate-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                  style={
                    selected
                      ? { boxShadow: `0 0 0 2px ${theme.primaryColor}` }
                      : undefined
                  }
                >
                  <input
                    type="radio"
                    name={block.id}
                    checked={selected}
                    onChange={() => setAnswer(block, opt.value, instant)}
                  />
                  <span className="font-medium">{opt.label}</span>
                </label>
              );
            })}
          </div>
        ) : block.type === "CHECKBOXES" ? (
          <div className="space-y-2 pt-1">
            {block.optionsJson.map((opt) => {
              const selected = Array.isArray(val) && val.includes(opt.value);
              return (
                <label
                  key={opt.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleCheckbox(block, opt.value)}
                  />
                  <span className="font-medium">{opt.label}</span>
                </label>
              );
            })}
          </div>
        ) : block.type === "DROPDOWN" ? (
          <select
            value={String(val ?? "")}
            onChange={(e) => setAnswer(block, e.target.value, instant && e.target.value !== "")}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
          >
            <option value="">Select an option...</option>
            {block.optionsJson.map((opt) => (
              <option key={opt.id} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : block.type === "RATING" ? (
          <div className="flex items-center gap-2 pt-2">
            {Array.from(
              { length: block.validationJson.max ?? 5 },
              (_, idx) => idx + 1
            ).map((n) => {
              const active = Number(val ?? 0) >= n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setAnswer(block, n, instant)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 transition"
                >
                  <Star
                    className={`h-8 w-8 ${
                      active ? "fill-amber-400 text-amber-400" : "text-slate-300"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : block.type === "SCALE" ? (
          <div className="flex flex-wrap gap-2 pt-2">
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
                onClick={() => setAnswer(block, n, instant)}
                className={`h-10 w-10 rounded-xl border text-sm font-semibold transition ${
                  Number(val) === n
                    ? "text-white border-transparent scale-105"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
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
          <label className="rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 p-5 text-center text-xs text-slate-600 flex flex-col items-center gap-1.5 cursor-pointer transition">
            <input
              type="file"
              className="hidden"
              onChange={(e) =>
                void handleFileUpload(block, e.target.files?.[0] ?? null)
              }
            />
            {uploadingId === block.id ? (
              <span className="inline-flex items-center gap-2 font-medium text-indigo-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading file...
              </span>
            ) : val && typeof val === "object" ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <FileCheck2 className="h-4 w-4" />
                {(val as { name?: string }).name ?? "File uploaded"}
              </span>
            ) : (
              <>
                <UploadCloud className="h-6 w-6 text-slate-400" />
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
            onChange={(e) => setAnswer(block, e.target.value)}
            onKeyDown={(e) => {
              if (singleCardMode && e.key === "Enter") {
                e.preventDefault();
                advanceOrAutoSubmitCard(answers, block);
              }
            }}
            placeholder={block.placeholder ?? "Type your answer..."}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        )}

        {err ? <p className="text-xs font-medium text-red-600">{err}</p> : null}
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen py-10 px-4 flex flex-col items-center justify-between relative overflow-hidden ${fontClass}`}
      style={{ backgroundColor: theme.backgroundColor, color: theme.textColor }}
    >
      <div
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-80 w-[34rem] rounded-full opacity-15 blur-3xl"
        style={{ backgroundColor: theme.primaryColor }}
      />
      <div className="w-full max-w-xl my-auto relative z-10">
        <div
          className={`${radiusClass} border border-slate-200/80 shadow-[0_22px_54px_-16px_rgba(15,23,42,0.16)] overflow-hidden transition-all`}
          style={{ backgroundColor: theme.cardColor }}
        >
          {theme.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={theme.coverImageUrl}
              alt={title}
              className="w-full h-36 object-cover"
            />
          ) : !isCardMode ? (
            <div className="h-2 w-full" style={{ backgroundColor: theme.primaryColor }} />
          ) : null}

          <div className="p-6 sm:p-9 space-y-6">
            {theme.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={theme.logoUrl} alt={title} className="h-9 w-auto object-contain" />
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
            ) : isCardMode && currentCardBlock ? (
              <div className="space-y-6">
                {/* Segmented Question Line (1 chunk per question) */}
                <SegmentedChunkProgress
                  chunks={chunkStates}
                  currentIndex={safeCardIdx}
                  primaryColor={theme.primaryColor}
                />

                <div className="flex items-center justify-between text-xs opacity-65">
                  <span>{headerIntro?.label ?? title}</span>
                  <span>
                    {safeCardIdx + 1} / {questionBlocks.length}
                  </span>
                </div>

                {globalError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    {globalError}
                  </div>
                ) : null}

                {/* Single Question Card */}
                <div className="py-2">{renderBlockInput(currentCardBlock, true)}</div>

                {isLastCard && requireConsent ? (
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => {
                        setConsentAccepted(e.target.checked);
                        setGlobalError(null);
                      }}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>
                      {settings.consentText ||
                        "I agree to the Privacy Policy and consent to having my submitted data processed."}{" "}
                      <a
                        href={consentPrivacyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-semibold"
                        style={{ color: theme.primaryColor }}
                      >
                        Privacy Policy
                      </a>
                      <span className="text-red-500 ml-1">*</span>
                    </span>
                  </label>
                ) : null}

                {/* Minimal Step Navigation (No heavy Submit button when autoAdvance is active) */}
                <div className="flex items-center justify-between pt-2">
                  {safeCardIdx > 0 ? (
                    <button
                      type="button"
                      onClick={() => setCardIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1 text-xs font-medium opacity-70 hover:opacity-100"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Previous
                    </button>
                  ) : (
                    <span />
                  )}

                  {submitting ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold opacity-80">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving...
                    </span>
                  ) : !autoAdvance ||
                    !isInstantAdvanceBlock(currentCardBlock.type) ||
                    (isLastCard && requireConsent) ? (
                    <button
                      type="button"
                      disabled={uploadingId !== null}
                      onClick={() => advanceOrAutoSubmitCard(answers, currentCardBlock)}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                      style={{ backgroundColor: theme.primaryColor }}
                    >
                      <span>{isLastCard ? (autoAdvance ? "Finish" : settings.submitLabel || "Submit") : "Next"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <span className="text-[11px] opacity-50">
                      {isLastCard ? "Select an option to finish" : "Select an option to continue"}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleClassicSubmit} className="space-y-5">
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

                  return renderBlockInput(block, false);
                })}

                {isLastPage && requireConsent ? (
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => {
                        setConsentAccepted(e.target.checked);
                        setGlobalError(null);
                      }}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>
                      {settings.consentText ||
                        "I agree to the Privacy Policy and consent to having my submitted data processed."}{" "}
                      <a
                        href={consentPrivacyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-semibold"
                        style={{ color: theme.primaryColor }}
                      >
                        Privacy Policy
                      </a>
                      <span className="text-red-500 ml-1">*</span>
                    </span>
                  </label>
                ) : null}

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
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all hover:opacity-95 disabled:opacity-60"
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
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

      <footer className="mt-8 relative z-10 flex flex-col items-center justify-center gap-2 text-center text-xs opacity-70">
        {footerBrandText ? (
          <div className="flex items-center justify-center gap-2">
            <span>{footerBrandText}</span>
            {showTwsLogoFooter ? (
              <TwsLogo size="sm" className="h-5 px-1.5 py-0.5 rounded-md" />
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
          <Link href={consentPrivacyHref} target="_blank" className="hover:underline">
            Privacy Policy
          </Link>
          <span aria-hidden="true">&bull;</span>
          <Link href="/terms" target="_blank" className="hover:underline">
            Terms
          </Link>
          {showReportAbuse ? (
            <>
              <span aria-hidden="true">&bull;</span>
              <Link
                href={`/report-abuse?account=${encodeURIComponent(accountSlug)}&form=${encodeURIComponent(formSlug)}`}
                target="_blank"
                className="hover:underline"
              >
                Report Abuse
              </Link>
            </>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
