import { z } from "zod";

const optStr = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
const optId = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
const optNum = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().nonnegative("Must be zero or more").nullable(),
);
const optDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : new Date(v as string)),
  z.date().nullable(),
);
const reqDate = z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date({ required_error: "Date is required" }));
const optEmail = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v ? v.toLowerCase() : null))
  .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email");
const currency = z.enum(["USD", "PKR", "GBP", "AED"]);
const priority = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export const leadSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required"),
    company: optStr,
    email: optEmail,
    phone: optStr,
    whatsapp: optStr,
    country: optStr,
    city: optStr,
    sourceId: optId,
    serviceId: optId,
    budget: optNum,
    budgetCurrency: currency.default("USD"),
    priority: priority.default("MEDIUM"),
    stageId: z.string().min(1, "Stage is required"),
    ownerId: optId,
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    notes: z.string().max(10000).optional().nullable(),
    lostReason: optStr,
    lostNote: optStr,
  })
  .refine((d) => d.email || d.phone || d.whatsapp, { message: "Add an email or a phone number", path: ["email"] });
export type LeadInput = z.input<typeof leadSchema>;

export const stageMoveSchema = z.object({
  stageId: z.string().min(1),
  lostReason: optStr,
  lostNote: optStr,
});

export const bulkLeadSchema = z.object({
  ids: z.array(z.string()).min(1, "Select at least one lead").max(1000),
  action: z.enum(["assign", "stage", "priority", "delete", "tag"]),
  ownerId: optId,
  stageId: optId,
  priority: priority.optional(),
  tag: optStr,
  lostReason: optStr,
});

export const convertLeadSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required"),
  contactFirstName: z.string().trim().min(1, "First name is required"),
  contactLastName: optStr,
  dealTitle: z.string().trim().min(2, "Deal title is required"),
  dealValue: z.preprocess((v) => Number(v), z.number().positive("Enter the deal value")),
  currency: currency,
  expectedCloseDate: optDate,
  stageId: z.string().min(1),
});

export const companySchema = z.object({
  name: z.string().trim().min(2, "Company name is required"),
  industry: optStr,
  website: optStr,
  email: optEmail,
  phone: optStr,
  country: optStr,
  city: optStr,
  address: optStr,
  notes: z.string().max(10000).optional().nullable(),
  ownerId: optId,
});

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: optStr,
  email: optEmail,
  phone: optStr,
  whatsapp: optStr,
  jobTitle: optStr,
  companyId: optId,
  ownerId: optId,
  notes: z.string().max(10000).optional().nullable(),
});

export const dealSchema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  value: z.preprocess((v) => Number(v), z.number().nonnegative("Enter a value")),
  currency: currency,
  probability: z.preprocess((v) => Number(v), z.number().int().min(0).max(100)),
  expectedCloseDate: optDate,
  stageId: z.string().min(1, "Stage is required"),
  serviceId: optId,
  companyId: optId,
  contactId: optId,
  leadId: optId,
  ownerId: optId,
  notes: z.string().max(10000).optional().nullable(),
  lostReason: optStr,
  lostNote: optStr,
});

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  description: z.string().max(5000).optional().nullable(),
  type: z.enum(["FOLLOW_UP", "CALL", "EMAIL", "MEETING", "TODO"]).default("FOLLOW_UP"),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
  priority: priority.default("MEDIUM"),
  dueAt: reqDate,
  reminderAt: optDate,
  recurrence: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]).default("NONE"),
  recurrenceEnd: optDate,
  assigneeId: optId,
  leadId: optId,
  dealId: optId,
  companyId: optId,
  contactId: optId,
  projectId: optId,
  milestoneId: optId,
});

export const activitySchema = z.object({
  type: z.enum(["CALL", "EMAIL", "WHATSAPP", "MEETING", "NOTE"]),
  subject: z.string().trim().min(2, "Add a short subject"),
  body: z.string().max(10000).optional().nullable(),
  outcome: optStr,
  nextStep: optStr,
  durationMin: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).max(1440).nullable()),
  occurredAt: optDate,
  leadId: optId,
  dealId: optId,
  companyId: optId,
  contactId: optId,
  projectId: optId,
  followUpAt: optDate,
});

const lineItem = z.object({
  serviceId: optId,
  description: z.string().trim().min(1, "Describe the item"),
  quantity: z.preprocess((v) => Number(v), z.number().positive("Qty must be above 0")),
  unitPrice: z.preprocess((v) => Number(v), z.number().nonnegative("Price can't be negative")),
});

const docBase = {
  currency: currency,
  discountType: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  discountValue: z.preprocess((v) => Number(v || 0), z.number().nonnegative()),
  taxRate: z.preprocess((v) => Number(v || 0), z.number().min(0).max(100)),
  notes: z.string().max(10000).optional().nullable(),
  companyId: optId,
  items: z.array(lineItem).min(1, "Add at least one line item"),
};

export const proposalSchema = z.object({
  ...docBase,
  title: z.string().trim().min(2, "Title is required"),
  status: z.enum(["DRAFT", "SENT", "ACCEPTED", "REJECTED"]).default("DRAFT"),
  issueDate: optDate,
  validUntil: optDate,
  terms: z.string().max(10000).optional().nullable(),
  contactId: optId,
  dealId: optId,
  leadId: optId,
});

export const invoiceSchema = z.object({
  ...docBase,
  issueDate: optDate,
  dueDate: reqDate,
  status: z.enum(["DRAFT", "SENT", "PARTIAL", "PAID", "CANCELLED"]).default("DRAFT"),
  proposalId: optId,
  projectId: optId,
  dealId: optId,
});

export const paymentSchema = z.object({
  amount: z.preprocess((v) => Number(v), z.number().positive("Enter an amount above 0")),
  method: z.enum(["BANK_TRANSFER", "CARD", "PAYPAL", "WISE", "PAYONEER", "CASH", "OTHER"]),
  paidAt: optDate,
  reference: optStr,
  note: optStr,
});

export const projectSchema = z.object({
  name: z.string().trim().min(2, "Project name is required"),
  description: z.string().max(10000).optional().nullable(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]).default("NOT_STARTED"),
  startDate: optDate,
  deadline: optDate,
  budget: optNum,
  currency: currency.default("USD"),
  companyId: optId,
  dealId: optId,
  managerId: optId,
});

export const milestoneSchema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  dueDate: optDate,
  completed: z.boolean().optional(),
});

export const userSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  role: z.enum(["ADMIN", "SALES_MANAGER", "SALES_EXECUTIVE", "PROJECT_MANAGER"]),
  title: optStr,
  phone: optStr,
  managerId: optId,
  active: z.boolean().default(true),
  password: z.string().min(8, "At least 8 characters").optional().or(z.literal("")),
});

export const targetSchema = z.object({
  dailyCallTarget: z.preprocess(Number, z.number().int().min(0).max(1000)),
  dailyActivityTarget: z.preprocess(Number, z.number().int().min(0).max(1000)),
  monthlyLeadTarget: z.preprocess(Number, z.number().int().min(0).max(100000)),
  monthlyRevenueTarget: z.preprocess(Number, z.number().min(0)),
});

export const notificationPrefsSchema = z.object({
  notifyLeadAssigned: z.boolean(),
  notifyTaskDue: z.boolean(),
  notifyDealWon: z.boolean(),
  notifyMentions: z.boolean(),
  notifyEmailDigest: z.boolean(),
});

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2),
  tagline: z.string().trim().max(120),
  email: optEmail,
  phone: optStr,
  website: optStr,
  address: optStr,
  taxNumber: optStr,
  defaultCurrency: currency,
  defaultTaxRate: z.preprocess(Number, z.number().min(0).max(100)),
  proposalPrefix: z.string().trim().min(1).max(8),
  invoicePrefix: z.string().trim().min(1).max(8),
  paymentTerms: z.string().max(5000).optional().nullable(),
  bankDetails: z.string().max(5000).optional().nullable(),
});

export const savedViewSchema = z.object({
  name: z.string().trim().min(2, "Name the view").max(60),
  filters: z.record(z.string()),
  shared: z.boolean().default(false),
});
