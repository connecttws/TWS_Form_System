import assert from "node:assert/strict";
import test from "node:test";
import {
  cloneFromTemplateSchema,
  createBlankFormSchema,
  createFormIntegrationSchema,
  updateAccountSettingsSchema,
  updateFormMetaSchema,
  validatePlanFormLimit,
} from "../src/lib/customer-validators";

test("validatePlanFormLimit enforces maxForms and maxFormsPerCustomer caps", () => {
  assert.deepEqual(validatePlanFormLimit(2, { maxForms: 3 }), { ok: true });
  assert.equal(validatePlanFormLimit(3, { maxForms: 3 }).ok, false);
  assert.equal(validatePlanFormLimit(15, { maxFormsPerCustomer: 15 }).ok, false);
  assert.deepEqual(validatePlanFormLimit(10, null), { ok: true });
});

test("createBlankFormSchema and cloneFromTemplateSchema validate form inputs", () => {
  const blankOk = createBlankFormSchema.safeParse({
    title: "Feedback Pulse",
    slug: "feedback-pulse",
    description: "Quick weekly customer pulse",
  });
  assert.equal(blankOk.success, true);

  const blankBadSlug = createBlankFormSchema.safeParse({
    title: "Feedback Pulse",
    slug: "Invalid Slug!",
  });
  assert.equal(blankBadSlug.success, false);

  const cloneOk = cloneFromTemplateSchema.safeParse({
    templateId: "11111111-1111-4111-8111-111111111111",
    title: "Custom Onboarding",
  });
  assert.equal(cloneOk.success, true);
});

test("updateFormMetaSchema, updateAccountSettingsSchema, and createFormIntegrationSchema validate cleanly", () => {
  assert.equal(
    updateFormMetaSchema.safeParse({ status: "PUBLISHED", title: "Updated Form" }).success,
    true
  );
  assert.equal(
    updateAccountSettingsSchema.safeParse({
      name: "Dr. Anand Clinic",
      timezone: "Asia/Kolkata",
      notifyOnSubmission: true,
      notificationEmail: "anand@clinic.com",
    }).success,
    true
  );
  assert.equal(
    createFormIntegrationSchema.safeParse({
      name: "CRM Webhook",
      type: "WEBHOOK",
      configJson: { url: "https://hooks.example.com/forms" },
    }).success,
    true
  );
});
