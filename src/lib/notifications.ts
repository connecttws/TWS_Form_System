import { tryDecryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { resolveAndAssertSafeWebhookUrl } from "@/lib/security";

interface SubmissionNotificationPayload {
  accountId: string;
  formId: string;
  formTitle: string;
  responseId: string;
  respondentEmail: string | null;
  totalScore: number | null;
  notifyOwnerOnSubmit: boolean;
  customNotificationEmail?: string | null;
  ownerEmail: string;
  answersSummary: Array<{ label: string; value: string | null }>;
}

/**
 * Best-effort notification & webhook dispatcher after a public form submission.
 * Enforces SSRF DNS/IP validation before outbound webhook calls and decrypts stored secrets.
 */
export async function dispatchSubmissionNotifications(
  payload: SubmissionNotificationPayload
): Promise<void> {
  try {
    const [integrations, emailPlatform] = await Promise.all([
      prisma.formIntegration.findMany({
        where: {
          accountId: payload.accountId,
          isEnabled: true,
          OR: [{ formId: payload.formId }, { formId: null }],
        },
      }),
      prisma.platformIntegration.findUnique({
        where: { provider: "EMAIL_SMTP_RESEND" },
      }),
    ]);

    // 1. Outbound Webhook triggers with SSRF validation
    const webhooks = integrations.filter((i) => i.type === "WEBHOOK");
    for (const hook of webhooks) {
      const cfg = (hook.configJson && typeof hook.configJson === "object"
        ? hook.configJson
        : {}) as { url?: string };

      if (cfg.url && (await resolveAndAssertSafeWebhookUrl(cfg.url))) {
        void fetch(cfg.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          redirect: "manual",
          body: JSON.stringify({
            event: "form.submitted",
            formId: payload.formId,
            formTitle: payload.formTitle,
            responseId: payload.responseId,
            respondentEmail: payload.respondentEmail,
            totalScore: payload.totalScore,
            answers: payload.answersSummary,
            submittedAt: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {});
      }
    }

    // 2. Email notifications via Resend when platform email integration is enabled
    if (!payload.notifyOwnerOnSubmit) return;

    const recipients = new Set<string>();
    const primaryRecipient = payload.customNotificationEmail?.trim() || payload.ownerEmail;
    if (primaryRecipient) recipients.add(primaryRecipient);

    for (const emailInt of integrations.filter((i) => i.type === "EMAIL_NOTIFY")) {
      const cfg = (emailInt.configJson && typeof emailInt.configJson === "object"
        ? emailInt.configJson
        : {}) as { recipientEmail?: string };
      if (cfg.recipientEmail) recipients.add(cfg.recipientEmail.trim());
    }

    if (!emailPlatform?.isEnabled || recipients.size === 0) return;

    const secrets = (emailPlatform.secretsJson && typeof emailPlatform.secretsJson === "object"
      ? emailPlatform.secretsJson
      : {}) as { apiKey?: string };
    const config = (emailPlatform.configJson && typeof emailPlatform.configJson === "object"
      ? emailPlatform.configJson
      : {}) as { defaultFromEmail?: string };

    const decryptedApiKey = secrets.apiKey ? tryDecryptSecret(secrets.apiKey) : "";
    if (!decryptedApiKey) return;

    const summaryLines = payload.answersSummary
      .map((a) => `${a.label}: ${a.value ?? "—"}`)
      .join("\n");

    void fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${decryptedApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.defaultFromEmail || "notifications@twsforms.com",
        to: Array.from(recipients),
        subject: `New submission: ${payload.formTitle}`,
        text: `A new response was submitted for "${payload.formTitle}".\n\n${summaryLines}`,
      }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  } catch (err) {
    console.error("Notification dispatch warning:", err);
  }
}
