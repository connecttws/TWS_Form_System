import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { Pool } from "pg";
import { buildClonedFormPayload } from "../src/lib/form-cloning";
import { INITIAL_FORM_TEMPLATES } from "../src/lib/templates-catalog";

try {
  process.loadEnvFile?.(".env");
} catch {
  // Ignore if .env is missing
}

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/tws_forms?schema=public";

function extractSchema(url: string): string {
  try {
    return new URL(url).searchParams.get("schema") || "public";
  } catch {
    return "public";
  }
}

const schema = extractSchema(connectionString);
const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool, { schema }) });

async function findOrCreatePlatformPlan(input: {
  name: string;
  slug: string;
  scope: "PLATFORM_AGENCY" | "PLATFORM_DIRECT";
  priceMonthlyCents: number;
  limitsJson: Prisma.InputJsonValue;
  allowsFullWhitelabel: boolean;
}) {
  const existing = await prisma.plan.findFirst({
    where: { scope: input.scope, slug: input.slug, agencyId: null },
  });
  if (existing) return existing;

  return prisma.plan.create({
    data: {
      name: input.name,
      slug: input.slug,
      scope: input.scope,
      agencyId: null,
      priceMonthlyCents: input.priceMonthlyCents,
      currency: "INR",
      limitsJson: input.limitsJson,
      allowsFullWhitelabel: input.allowsFullWhitelabel,
    },
  });
}

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 12);

  // 1. Platform Plans
  const agencyProPlan = await findOrCreatePlatformPlan({
    name: "Agency Pro",
    slug: "agency-pro",
    scope: "PLATFORM_AGENCY",
    priceMonthlyCents: 990000,
    limitsJson: {
      maxCustomers: 50,
      maxFormsPerCustomer: 50,
      maxSubmissionsPerMonth: 25000,
      maxFileUploadMb: 25,
      allowsCustomDomain: true,
      allowsFullWhitelabel: true,
      allowsWebhooks: true,
    },
    allowsFullWhitelabel: true,
  });

  await findOrCreatePlatformPlan({
    name: "Agency Starter",
    slug: "agency-starter",
    scope: "PLATFORM_AGENCY",
    priceMonthlyCents: 490000,
    limitsJson: {
      maxCustomers: 15,
      maxFormsPerCustomer: 15,
      maxSubmissionsPerMonth: 5000,
      maxFileUploadMb: 10,
      allowsCustomDomain: false,
      allowsFullWhitelabel: false,
      allowsWebhooks: false,
    },
    allowsFullWhitelabel: false,
  });

  const directGrowthPlan = await findOrCreatePlatformPlan({
    name: "Direct Growth",
    slug: "direct-growth",
    scope: "PLATFORM_DIRECT",
    priceMonthlyCents: 149900,
    limitsJson: {
      maxForms: 25,
      maxSubmissionsPerMonth: 5000,
      maxFileUploadMb: 15,
      allowsCustomDomain: false,
      allowsFullWhitelabel: false,
      allowsWebhooks: true,
    },
    allowsFullWhitelabel: false,
  });

  await findOrCreatePlatformPlan({
    name: "Direct Free",
    slug: "direct-free",
    scope: "PLATFORM_DIRECT",
    priceMonthlyCents: 0,
    limitsJson: {
      maxForms: 3,
      maxSubmissionsPerMonth: 250,
      maxFileUploadMb: 5,
      allowsCustomDomain: false,
      allowsFullWhitelabel: false,
      allowsWebhooks: false,
    },
    allowsFullWhitelabel: false,
  });

  // 2. SuperMan Admin
  await prisma.user.upsert({
    where: { email: "superman@twsforms.com" },
    update: {},
    create: {
      email: "superman@twsforms.com",
      name: "TWS SuperMan Admin",
      passwordHash,
      role: "SUPER_ADMIN",
    },
  });

  // 3. White-Label Agency: ABC Marketing Agency
  const abcAgency = await prisma.agency.upsert({
    where: { slug: "abc" },
    update: {},
    create: {
      name: "ABC Marketing Agency",
      slug: "abc",
      status: "ACTIVE",
      whitelabelMode: "FULL",
      customDomain: "forms.abcmarketing.local",
      domainVerified: true,
      planId: agencyProPlan.id,
      brandingJson: {
        brandName: "ABC Forms Cloud",
        primaryColor: "#7C3AED",
        accentColor: "#1E1B4B",
        supportEmail: "support@abcmarketing.com",
        emailSenderName: "ABC Forms Cloud",
      },
      commercialRulesJson: {
        minCustomerMonthlyPriceCents: 49900,
        maxDiscountPercent: 25,
        maxCustomers: 50,
      },
    },
  });

  const agencyCustomerPlan = await prisma.plan.upsert({
    where: {
      scope_slug_agencyId: {
        scope: "AGENCY_CUSTOMER",
        slug: "client-standard",
        agencyId: abcAgency.id,
      },
    },
    update: {},
    create: {
      name: "ABC Client Standard",
      slug: "client-standard",
      scope: "AGENCY_CUSTOMER",
      agencyId: abcAgency.id,
      priceMonthlyCents: 99900,
      currency: "INR",
      limitsJson: {
        maxForms: 20,
        maxSubmissionsPerMonth: 2500,
        maxFileUploadMb: 15,
      },
      allowsFullWhitelabel: false,
    },
  });

  await prisma.user.upsert({
    where: { email: "agency@abcmarketing.com" },
    update: {},
    create: {
      email: "agency@abcmarketing.com",
      name: "ABC Agency Admin",
      passwordHash,
      role: "AGENCY_ADMIN",
      agencyId: abcAgency.id,
    },
  });

  // 4. Agency Customers: Dr. Anand Clinic & Fitness Coach Rahul
  const drAnandAccount = await prisma.account.upsert({
    where: { agencyId_slug: { agencyId: abcAgency.id, slug: "dr-anand" } },
    update: {},
    create: {
      agencyId: abcAgency.id,
      name: "Dr. Anand Clinic",
      slug: "dr-anand",
      ownerEmail: "anand@clinic.com",
      timezone: "Asia/Kolkata",
      status: "ACTIVE",
      planId: agencyCustomerPlan.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "anand@clinic.com" },
    update: {},
    create: {
      email: "anand@clinic.com",
      name: "Dr. Anand",
      passwordHash,
      role: "CUSTOMER_ADMIN",
      agencyId: abcAgency.id,
      accountId: drAnandAccount.id,
    },
  });

  const rahulAccount = await prisma.account.upsert({
    where: { agencyId_slug: { agencyId: abcAgency.id, slug: "coach-rahul" } },
    update: {},
    create: {
      agencyId: abcAgency.id,
      name: "Fitness Coach Rahul",
      slug: "coach-rahul",
      ownerEmail: "rahul@fitness.com",
      timezone: "Asia/Kolkata",
      status: "ACTIVE",
      planId: agencyCustomerPlan.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "rahul@fitness.com" },
    update: {},
    create: {
      email: "rahul@fitness.com",
      name: "Fitness Coach Rahul",
      passwordHash,
      role: "CUSTOMER_ADMIN",
      agencyId: abcAgency.id,
      accountId: rahulAccount.id,
    },
  });

  // 5. Direct TWS Customer: Consultant Vimal (agencyId = null)
  const existingVimal = await prisma.account.findFirst({
    where: { agencyId: null, slug: "vimal" },
  });

  const vimalAccount =
    existingVimal ??
    (await prisma.account.create({
      data: {
        agencyId: null,
        name: "Consultant Vimal",
        slug: "vimal",
        ownerEmail: "vimal@consulting.com",
        timezone: "Asia/Kolkata",
        status: "ACTIVE",
        planId: directGrowthPlan.id,
      },
    }));

  await prisma.user.upsert({
    where: { email: "vimal@consulting.com" },
    update: {},
    create: {
      email: "vimal@consulting.com",
      name: "Consultant Vimal",
      passwordHash,
      role: "CUSTOMER_ADMIN",
      agencyId: null,
      accountId: vimalAccount.id,
    },
  });

  // 6. Seed 12 Ready-Made Editable Form Templates
  const seededTemplates = new Map<string, Awaited<ReturnType<typeof prisma.formTemplate.upsert>>>();
  for (const tpl of INITIAL_FORM_TEMPLATES) {
    const mergedSettings = {
      ...tpl.settings,
      ...(tpl.tags ? { tags: tpl.tags } : {}),
      ...(tpl.implementationRecommendations
        ? { implementationRecommendations: tpl.implementationRecommendations }
        : {}),
    };
    const record = await prisma.formTemplate.upsert({
      where: { slug: tpl.slug },
      update: {
        title: tpl.title,
        category: tpl.category,
        useCase: tpl.useCase,
        description: tpl.description,
        sortOrder: tpl.sortOrder,
        blocksJson: tpl.blocks as unknown as Prisma.InputJsonValue,
        themeJson: tpl.theme as unknown as Prisma.InputJsonValue,
        settingsJson: mergedSettings as unknown as Prisma.InputJsonValue,
      },
      create: {
        slug: tpl.slug,
        title: tpl.title,
        category: tpl.category,
        useCase: tpl.useCase,
        description: tpl.description,
        sortOrder: tpl.sortOrder,
        blocksJson: tpl.blocks as unknown as Prisma.InputJsonValue,
        themeJson: tpl.theme as unknown as Prisma.InputJsonValue,
        settingsJson: mergedSettings as unknown as Prisma.InputJsonValue,
        isActive: true,
      },
    });
    seededTemplates.set(tpl.slug, record);
  }

  // 7. Seed independent cloned forms & sample submissions for Dr. Anand and Vimal
  const sampleSeedPairs = [
    {
      account: drAnandAccount,
      templateSlug: "health-assessment",
      formTitle: "New Patient Health Intake",
      formSlug: "patient-health-intake",
      respondentEmail: "aarav.patel@example.com",
    },
    {
      account: vimalAccount,
      templateSlug: "business-audit",
      formTitle: "Q4 Growth Audit Checklist",
      formSlug: "growth-audit-checklist",
      respondentEmail: "founder@apexretail.com",
    },
  ];

  for (const pair of sampleSeedPairs) {
    const template = seededTemplates.get(pair.templateSlug);
    if (!template) continue;

    let form = await prisma.form.findUnique({
      where: { accountId_slug: { accountId: pair.account.id, slug: pair.formSlug } },
      include: { blocks: true },
    });

    if (!form) {
      const cloned = buildClonedFormPayload(template, {
        title: pair.formTitle,
        slug: pair.formSlug,
      });

      form = await prisma.form.create({
        data: {
          accountId: pair.account.id,
          agencyId: pair.account.agencyId,
          templateId: cloned.templateId,
          title: cloned.title,
          slug: cloned.slug,
          description: cloned.description,
          status: "PUBLISHED",
          themeJson: cloned.themeJson,
          settingsJson: cloned.settingsJson,
          viewCount: 24,
          submissionCount: 1,
          publishedAt: new Date(),
          blocks: {
            create: cloned.blocks,
          },
        },
        include: { blocks: true },
      });

      const inputBlocks = form.blocks.filter(
        (b) => b.type !== "HEADING" && b.type !== "PARAGRAPH" && b.type !== "DIVIDER"
      );

      await prisma.formResponse.create({
        data: {
          formId: form.id,
          accountId: pair.account.id,
          agencyId: pair.account.agencyId,
          respondentEmail: pair.respondentEmail,
          totalScore: pair.templateSlug === "business-audit" ? 11 : null,
          metadataJson: { source: "seed", userAgent: "Mozilla/5.0" },
          answers: {
            create: inputBlocks.slice(0, 2).map((b, idx) => ({
              blockId: b.id,
              blockLabelSnapshot: b.label,
              blockTypeSnapshot: b.type,
              valueText: idx === 0 ? "Aarav Patel" : pair.respondentEmail,
            })),
          },
        },
      });
    }
  }

  console.log(
    `Seeded TWS Forms: ${INITIAL_FORM_TEMPLATES.length} templates, multi-tenant accounts, and sample forms.`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
