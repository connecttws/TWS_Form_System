"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  isChoiceBlockType,
  isInputBlockType,
  type BuilderBlockState,
} from "@/lib/block-catalog";
import type { FormBlockOption, FormSettingsConfig, FormThemeConfig } from "@/types/forms";

interface BlockInspectorPanelProps {
  selectedBlock: BuilderBlockState | null;
  allBlocks: BuilderBlockState[];
  onChangeBlock: (updated: BuilderBlockState) => void;
  slug: string;
  onChangeSlug: (next: string) => void;
  theme: FormThemeConfig;
  onChangeTheme: (next: FormThemeConfig) => void;
  settings: FormSettingsConfig;
  onChangeSettings: (next: FormSettingsConfig) => void;
  onPreviewViewport?: (viewport: "desktop" | "mobile") => void;
}

export function BlockInspectorPanel({
  selectedBlock,
  allBlocks,
  onChangeBlock,
  slug,
  onChangeSlug,
  theme,
  onChangeTheme,
  settings,
  onChangeSettings,
  onPreviewViewport,
}: BlockInspectorPanelProps) {
  const [tab, setTab] = useState<"block" | "design" | "settings">("block");

  function updateSelected(patch: Partial<BuilderBlockState>) {
    if (!selectedBlock) return;
    onChangeBlock({ ...selectedBlock, ...patch });
  }

  function addOption() {
    if (!selectedBlock) return;
    const idx = selectedBlock.optionsJson.length + 1;
    const nextOption: FormBlockOption = {
      id: `opt-${Date.now()}-${idx}`,
      label: `Option ${idx}`,
      value: `option_${idx}`,
    };
    updateSelected({ optionsJson: [...selectedBlock.optionsJson, nextOption] });
  }

  function updateOption(optionId: string, patch: Partial<FormBlockOption>) {
    if (!selectedBlock) return;
    updateSelected({
      optionsJson: selectedBlock.optionsJson.map((o) =>
        o.id === optionId ? { ...o, ...patch } : o
      ),
    });
  }

  function removeOption(optionId: string) {
    if (!selectedBlock) return;
    updateSelected({
      optionsJson: selectedBlock.optionsJson.filter((o) => o.id !== optionId),
    });
  }

  return (
    <aside className="tws-app-sidebar w-80 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full overflow-hidden">
      <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
        {(["block", "design", "settings"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`py-3 capitalize border-b-2 transition ${
              tab === t
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/40"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs tws-dark-surface">
        {tab === "block" ? (
          selectedBlock ? (
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Block Type</span>
                <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                  {selectedBlock.type}
                </span>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  Label / Question
                </label>
                <input
                  value={selectedBlock.label}
                  onChange={(e) => updateSelected({ label: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  Help Description
                </label>
                <textarea
                  rows={2}
                  value={selectedBlock.description}
                  onChange={(e) => updateSelected({ description: e.target.value })}
                  placeholder="Optional helper text shown under the label"
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs"
                />
              </div>

              {isInputBlockType(selectedBlock.type) ? (
                <>
                  <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <span>Required field</span>
                    <input
                      type="checkbox"
                      checked={selectedBlock.required}
                      onChange={(e) => updateSelected({ required: e.target.checked })}
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                  </label>

                  {!isChoiceBlockType(selectedBlock.type) &&
                  selectedBlock.type !== "RATING" &&
                  selectedBlock.type !== "SCALE" &&
                  selectedBlock.type !== "FILE_UPLOAD" ? (
                    <>
                      <div>
                        <label className="block font-medium text-slate-700">Placeholder</label>
                        <input
                          value={selectedBlock.placeholder}
                          onChange={(e) => updateSelected({ placeholder: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700">Default Value</label>
                        <input
                          value={selectedBlock.defaultValue}
                          onChange={(e) => updateSelected({ defaultValue: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                    </>
                  ) : null}

                  {(selectedBlock.type === "SHORT_TEXT" || selectedBlock.type === "LONG_TEXT") ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-slate-700">Min Length</label>
                        <input
                          type="number"
                          min={0}
                          value={selectedBlock.validationJson.minLength ?? ""}
                          onChange={(e) =>
                            updateSelected({
                              validationJson: {
                                ...selectedBlock.validationJson,
                                minLength: e.target.value ? Number(e.target.value) : undefined,
                              },
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700">Max Length</label>
                        <input
                          type="number"
                          min={1}
                          value={selectedBlock.validationJson.maxLength ?? ""}
                          onChange={(e) =>
                            updateSelected({
                              validationJson: {
                                ...selectedBlock.validationJson,
                                maxLength: e.target.value ? Number(e.target.value) : undefined,
                              },
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  ) : null}

                  {selectedBlock.type === "FILE_UPLOAD" ? (
                    <div className="space-y-2">
                      <div>
                        <label className="block font-medium text-slate-700">Max File Size (MB)</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={selectedBlock.validationJson.maxFileSizeMb ?? 10}
                          onChange={(e) =>
                            updateSelected({
                              validationJson: {
                                ...selectedBlock.validationJson,
                                maxFileSizeMb: Number(e.target.value) || 10,
                              },
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  ) : null}

                  {isChoiceBlockType(selectedBlock.type) ? (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">Options</span>
                        <button
                          type="button"
                          onClick={addOption}
                          className="inline-flex items-center gap-1 text-indigo-600 font-semibold hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Option
                        </button>
                      </div>
                      <div className="space-y-2">
                        {selectedBlock.optionsJson.map((opt) => (
                          <div key={opt.id} className="flex items-center gap-1.5">
                            <input
                              value={opt.label}
                              onChange={(e) =>
                                updateOption(opt.id, {
                                  label: e.target.value,
                                  value: e.target.value
                                    .toLowerCase()
                                    .replace(/[^a-z0-9]+/g, "_")
                                    .replace(/^_|_$/g, "") || opt.id,
                                })
                              }
                              className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="number"
                              title="Optional score weight"
                              placeholder="Pts"
                              value={opt.score ?? ""}
                              onChange={(e) =>
                                updateOption(opt.id, {
                                  score: e.target.value ? Number(e.target.value) : undefined,
                                })
                              }
                              className="w-14 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={selectedBlock.optionsJson.length <= 1}
                              onClick={() => removeOption(opt.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">Conditional Visibility</span>
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">
                        {selectedBlock.logicJson.length} rules
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Schema-ready for Phase 10 conditional branching across{" "}
                      {Math.max(0, allBlocks.length - 1)} sibling blocks.
                    </p>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <p className="text-slate-500">Select a block on the canvas to edit its properties.</p>
          )
        ) : null}

        {tab === "design" ? (
          <div className="space-y-4">
            <div>
              <label className="block font-medium text-slate-700">Primary Accent Color</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  value={theme.primaryColor}
                  onChange={(e) => onChangeTheme({ ...theme, primaryColor: e.target.value })}
                  className="h-8 w-10 rounded border border-slate-300 cursor-pointer"
                />
                <input
                  value={theme.primaryColor}
                  onChange={(e) => onChangeTheme({ ...theme, primaryColor: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700">Page Background</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  value={theme.backgroundColor}
                  onChange={(e) => onChangeTheme({ ...theme, backgroundColor: e.target.value })}
                  className="h-8 w-10 rounded border border-slate-300 cursor-pointer"
                />
                <input
                  value={theme.backgroundColor}
                  onChange={(e) => onChangeTheme({ ...theme, backgroundColor: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700">Font Family</label>
              <select
                value={theme.fontFamily}
                onChange={(e) =>
                  onChangeTheme({
                    ...theme,
                    fontFamily: e.target.value as FormThemeConfig["fontFamily"],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="sans">Modern Sans</option>
                <option value="serif">Editorial Serif</option>
                <option value="mono">Technical Mono</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700">Corner Radius</label>
              <select
                value={theme.borderRadius}
                onChange={(e) =>
                  onChangeTheme({
                    ...theme,
                    borderRadius: e.target.value as FormThemeConfig["borderRadius"],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="sm">Subtle</option>
                <option value="md">Rounded</option>
                <option value="lg">Pill / Soft Card</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700">Header Logo URL</label>
              <input
                value={theme.logoUrl ?? ""}
                onChange={(e) =>
                  onChangeTheme({ ...theme, logoUrl: e.target.value.trim() || null })
                }
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700">Cover Image URL</label>
              <input
                value={theme.coverImageUrl ?? ""}
                onChange={(e) =>
                  onChangeTheme({ ...theme, coverImageUrl: e.target.value.trim() || null })
                }
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
          </div>
        ) : null}

        {tab === "settings" ? (
          <div className="space-y-4">
            <div>
              <label className="block font-medium text-slate-700">Form Layout Mode</label>
              <select
                value={settings.layoutMode ?? "one_by_one"}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    layoutMode: e.target.value as "classic" | "one_by_one",
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="one_by_one">One Question Per Card (Segmented)</option>
                <option value="classic">Classic Scroll (All fields)</option>
              </select>
              {onPreviewViewport ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 py-2 text-[11px] text-indigo-800 dark:text-indigo-200">
                  <span>Check live preview:</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onPreviewViewport("desktop")}
                      className="rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
                    >
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewViewport("mobile")}
                      className="rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
                    >
                      Mobile
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {(settings.layoutMode ?? "one_by_one") === "one_by_one" ? (
              <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 cursor-pointer">
                <span>Auto-advance &amp; auto-submit (No Submit button)</span>
                <input
                  type="checkbox"
                  checked={settings.autoAdvance ?? true}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, autoAdvance: e.target.checked })
                  }
                  className="rounded border-slate-300"
                />
              </label>
            ) : null}

            <div>
              <label className="block font-medium text-slate-700">Public URL Slug</label>
              <input
                value={slug}
                onChange={(e) => onChangeSlug(e.target.value.toLowerCase())}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </div>

            {settings.layoutMode !== "one_by_one" || settings.autoAdvance === false ? (
              <div>
                <label className="block font-medium text-slate-700">Submit Button Label</label>
                <input
                  value={settings.submitLabel}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, submitLabel: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            ) : null}

            <div>
              <label className="block font-medium text-slate-700">After Submission</label>
              <select
                value={settings.afterSubmitAction}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    afterSubmitAction: e.target.value as "thank_you" | "redirect",
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="thank_you">Show Thank-You Screen</option>
                <option value="redirect">Redirect / Open Next Task (e.g. Calendar)</option>
              </select>
            </div>

            {settings.afterSubmitAction === "thank_you" ? (
              <>
                <div>
                  <label className="block font-medium text-slate-700">Thank-You Title</label>
                  <input
                    value={settings.thankYouTitle}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, thankYouTitle: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Thank-You Message</label>
                  <textarea
                    rows={3}
                    value={settings.thankYouMessage}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, thankYouMessage: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block font-medium text-slate-700">
                    Next Task / Redirect URL (e.g. TWS Calendar)
                  </label>
                  <input
                    value={settings.redirectUrl ?? ""}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, redirectUrl: e.target.value })
                    }
                    placeholder="https://cal.tws.com/your-slug/discovery"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 cursor-pointer">
                  <span>Pass email &amp; name in redirect URL</span>
                  <input
                    type="checkbox"
                    checked={settings.passAnswersToRedirect ?? false}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        passAnswersToRedirect: e.target.checked,
                      })
                    }
                    className="rounded border-slate-300"
                  />
                </label>
              </div>
            )}

            <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 cursor-pointer">
              <span>Notify owner on submit</span>
              <input
                type="checkbox"
                checked={settings.notifyOwnerOnSubmit}
                onChange={(e) =>
                  onChangeSettings({ ...settings, notifyOwnerOnSubmit: e.target.checked })
                }
                className="rounded border-slate-300"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 cursor-pointer">
              <span>Accepting responses</span>
              <input
                type="checkbox"
                checked={settings.isAcceptingResponses}
                onChange={(e) =>
                  onChangeSettings({ ...settings, isAcceptingResponses: e.target.checked })
                }
                className="rounded border-slate-300"
              />
            </label>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Privacy &amp; Compliance
              </p>

              <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 cursor-pointer">
                <span>Require consent checkbox</span>
                <input
                  type="checkbox"
                  checked={settings.showConsentCheckbox ?? false}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      showConsentCheckbox: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300"
                />
              </label>

              {settings.showConsentCheckbox ? (
                <>
                  <div>
                    <label className="block font-medium text-slate-700">Consent Notice Text</label>
                    <textarea
                      rows={2}
                      value={
                        settings.consentText ??
                        "I agree to the Privacy Policy and consent to having my submitted data processed."
                      }
                      onChange={(e) =>
                        onChangeSettings({ ...settings, consentText: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700">
                      Privacy Policy URL (optional)
                    </label>
                    <input
                      value={settings.privacyPolicyUrl ?? ""}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          privacyPolicyUrl: e.target.value || null,
                        })
                      }
                      placeholder="https://yourdomain.com/privacy (or leave blank for /privacy)"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                </>
              ) : null}

              <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 cursor-pointer">
                <span>Show &ldquo;Report Abuse&rdquo; link</span>
                <input
                  type="checkbox"
                  checked={settings.showReportAbuse ?? true}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, showReportAbuse: e.target.checked })
                  }
                  className="rounded border-slate-300"
                />
              </label>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
