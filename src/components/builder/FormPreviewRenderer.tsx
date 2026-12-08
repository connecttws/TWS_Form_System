"use client";

import { Star, UploadCloud } from "lucide-react";
import { useMemo, useState } from "react";
import type { BuilderBlockState } from "@/lib/block-catalog";
import type { FormSettingsConfig, FormThemeConfig } from "@/types/forms";

interface FormPreviewRendererProps {
  title: string;
  theme: FormThemeConfig;
  settings: FormSettingsConfig;
  blocks: BuilderBlockState[];
  viewport: "desktop" | "mobile";
}

export function FormPreviewRenderer({
  title,
  theme,
  settings,
  blocks,
  viewport,
}: FormPreviewRendererProps) {
  const [pageIdx, setPageIdx] = useState(0);
  const [submittedPreview, setSubmittedPreview] = useState(false);
  const [ratingPreview, setRatingPreview] = useState<Record<string, number>>({});

  const pages = useMemo(() => {
    const grouped: BuilderBlockState[][] = [[]];
    for (const block of blocks) {
      if (block.type === "PAGE_BREAK") {
        grouped.push([]);
      } else {
        grouped[grouped.length - 1].push(block);
      }
    }
    return grouped.filter((p) => p.length > 0).length > 0 ? grouped : [[]];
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

  return (
    <div
      className={`mx-auto transition-all duration-200 ${fontClass} ${
        viewport === "mobile"
          ? "w-[390px] border-8 border-slate-900 rounded-[2.25rem] shadow-xl overflow-hidden"
          : "w-full max-w-2xl"
      }`}
      style={{ backgroundColor: theme.backgroundColor, color: theme.textColor }}
    >
      <div className="p-6 sm:p-8 min-h-[480px]">
        <div
          className={`${radiusClass} border border-slate-200/80 shadow-sm overflow-hidden`}
          style={{ backgroundColor: theme.cardColor }}
        >
          {theme.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={theme.coverImageUrl}
              alt="Form cover"
              className="w-full h-36 object-cover"
            />
          ) : (
            <div className="h-2 w-full" style={{ backgroundColor: theme.primaryColor }} />
          )}

          <div className="p-6 sm:p-8 space-y-5">
            {theme.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={theme.logoUrl} alt={title} className="h-9 w-auto object-contain" />
            ) : null}

            {submittedPreview ? (
              <div className="py-10 text-center space-y-2">
                <div
                  className="mx-auto h-10 w-10 rounded-full flex items-center justify-center text-white text-lg font-bold"
                  style={{ backgroundColor: theme.primaryColor }}
                >
                  ✓
                </div>
                <h3 className="text-lg font-bold">{settings.thankYouTitle || "Thank you!"}</h3>
                <p className="text-sm opacity-75">{settings.thankYouMessage}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedPreview(false);
                    setPageIdx(0);
                  }}
                  className="mt-4 text-xs font-semibold underline"
                  style={{ color: theme.primaryColor }}
                >
                  Reset Preview
                </button>
              </div>
            ) : (
              <>
                {pages.length > 1 ? (
                  <div className="flex items-center justify-between text-[11px] opacity-60">
                    <span>
                      Step {safePageIdx + 1} of {pages.length}
                    </span>
                    <div className="w-32 h-1.5 bg-slate-200 rounded-full overflow-hidden">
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

                {currentBlocks.map((block) => {
                  if (block.type === "HEADING") {
                    return (
                      <div key={block.clientId} className="space-y-1">
                        <h2 className="text-xl font-bold">{block.label}</h2>
                        {block.description ? (
                          <p className="text-sm opacity-75">{block.description}</p>
                        ) : null}
                      </div>
                    );
                  }
                  if (block.type === "PARAGRAPH") {
                    return (
                      <p key={block.clientId} className="text-sm opacity-80 leading-relaxed">
                        {block.label}
                      </p>
                    );
                  }
                  if (block.type === "DIVIDER") {
                    return <hr key={block.clientId} className="border-slate-200" />;
                  }
                  if (block.type === "MEDIA") {
                    return (
                      <div
                        key={block.clientId}
                        className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500"
                      >
                        {block.placeholder ? `Media: ${block.placeholder}` : block.label}
                      </div>
                    );
                  }

                  return (
                    <div key={block.clientId} className="space-y-1.5">
                      <label className="block text-sm font-medium">
                        {block.label}
                        {block.required ? <span className="text-red-500 ml-1">*</span> : null}
                      </label>
                      {block.description ? (
                        <p className="text-xs opacity-70">{block.description}</p>
                      ) : null}

                      {block.type === "LONG_TEXT" ? (
                        <textarea
                          rows={3}
                          placeholder={block.placeholder}
                          defaultValue={block.defaultValue}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900"
                        />
                      ) : block.type === "MULTIPLE_CHOICE" ? (
                        <div className="space-y-2 pt-1">
                          {block.optionsJson.map((opt) => (
                            <label
                              key={opt.id}
                              className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                            >
                              <input type="radio" name={block.clientId} value={opt.value} />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      ) : block.type === "CHECKBOXES" ? (
                        <div className="space-y-2 pt-1">
                          {block.optionsJson.map((opt) => (
                            <label
                              key={opt.id}
                              className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                            >
                              <input type="checkbox" value={opt.value} />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      ) : block.type === "DROPDOWN" ? (
                        <select className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900">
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
                          ).map((val) => {
                            const active = (ratingPreview[block.clientId] ?? 0) >= val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  setRatingPreview((prev) => ({ ...prev, [block.clientId]: val }))
                                }
                                className="p-1"
                              >
                                <Star
                                  className={`h-6 w-6 ${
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
                              onClick={() =>
                                setRatingPreview((prev) => ({ ...prev, [block.clientId]: n }))
                              }
                              className={`h-8 w-8 rounded-lg border text-xs font-semibold ${
                                ratingPreview[block.clientId] === n
                                  ? "text-white border-transparent"
                                  : "border-slate-200 bg-white text-slate-700"
                              }`}
                              style={
                                ratingPreview[block.clientId] === n
                                  ? { backgroundColor: theme.primaryColor }
                                  : undefined
                              }
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      ) : block.type === "FILE_UPLOAD" ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500 flex flex-col items-center gap-1">
                          <UploadCloud className="h-5 w-5 text-slate-400" />
                          <span>Click to upload (max {block.validationJson.maxFileSizeMb ?? 10}MB)</span>
                        </div>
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
                          placeholder={block.placeholder}
                          defaultValue={block.defaultValue}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900"
                        />
                      )}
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

                  {isLastPage ? (
                    <button
                      type="button"
                      onClick={() => setSubmittedPreview(true)}
                      className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white"
                      style={{ backgroundColor: theme.primaryColor }}
                    >
                      {settings.submitLabel || "Submit"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPageIdx((p) => Math.min(pages.length - 1, p + 1))}
                      className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white"
                      style={{ backgroundColor: theme.primaryColor }}
                    >
                      Continue
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
