/* SERPTRIX CRM — demo data seed. Run with `npm run db:seed` (also runs after `prisma migrate reset`). */
import { PrismaClient, type Priority, type ActivityType, type TaskType, type Prisma } from "@prisma/client";
import { faker } from "@faker-js/faker";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { addDays, addHours, setHours, setMinutes, startOfDay, subDays } from "date-fns";

const prisma = new PrismaClient();
faker.seed(20261221);

const id = (): string => randomUUID();
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(faker.number.float({ min: 0, max: 0.9999 }) * arr.length)];
const chance = (p: number) => faker.number.float({ min: 0, max: 1 }) < p;
const weighted = <T,>(items: [T, number][]) => {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let r = faker.number.float({ min: 0, max: total });
  for (const [v, w] of items) {
    if ((r -= w) <= 0) return v;
  }
  return items[items.length - 1][0];
};
const atWorkHour = (d: Date) => setMinutes(setHours(d, faker.number.int({ min: 9, max: 18 })), pick([0, 15, 30, 45]));
const round = (n: number, step = 50) => Math.round(n / step) * step;

const NOW = new Date();
const TODAY = startOfDay(NOW);

const COUNTRIES: { country: string; cities: string[]; dial: string; currency: string }[] = [
  { country: "United States", cities: ["New York", "Austin", "Chicago", "San Diego", "Miami", "Seattle"], dial: "+1", currency: "USD" },
  { country: "United Kingdom", cities: ["London", "Manchester", "Birmingham", "Leeds", "Bristol"], dial: "+44", currency: "GBP" },
  { country: "United Arab Emirates", cities: ["Dubai", "Abu Dhabi", "Sharjah"], dial: "+971", currency: "AED" },
  { country: "Pakistan", cities: ["Lahore", "Karachi", "Islamabad", "Faisalabad"], dial: "+92", currency: "PKR" },
  { country: "Canada", cities: ["Toronto", "Vancouver", "Calgary"], dial: "+1", currency: "USD" },
  { country: "Australia", cities: ["Sydney", "Melbourne", "Brisbane"], dial: "+61", currency: "USD" },
  { country: "Saudi Arabia", cities: ["Riyadh", "Jeddah"], dial: "+966", currency: "USD" },
  { country: "Germany", cities: ["Berlin", "Munich", "Hamburg"], dial: "+49", currency: "USD" },
];

const INDUSTRIES = ["E-commerce", "Real Estate", "Healthcare", "Education", "Restaurants", "Logistics", "Legal", "SaaS", "Travel", "Fitness", "Construction", "Fashion", "Automotive", "Finance"];

const SERVICES = [
  { name: "Web Development", price: 2500, desc: "Custom websites, WordPress, Shopify and headless builds" },
  { name: "SEO", price: 800, desc: "Technical, on-page and off-page SEO retainers" },
  { name: "Social Media Marketing", price: 600, desc: "Content, community and paid social management" },
  { name: "PPC Advertising", price: 700, desc: "Google Ads and Meta Ads campaign management" },
  { name: "App Development", price: 9000, desc: "iOS, Android and cross-platform apps" },
  { name: "Custom Software", price: 15000, desc: "Bespoke business software, CRMs, portals and integrations" },
  { name: "Branding", price: 1500, desc: "Logo, identity and brand guidelines" },
];

const SOURCES = ["Website", "Facebook Ads", "Google Ads", "LinkedIn", "Upwork", "Fiverr", "Referral", "Cold Call", "Cold Email", "Other"];
const LOST_REASONS = ["Budget too low", "Chose a competitor", "No response", "Timing not right", "Not a good fit", "Went in-house", "Other"];
const TAGS = ["hot", "returning", "enterprise", "startup", "retainer", "urgent", "agency", "e-commerce", "local", "international"];

const STAGES = [
  { name: "New", tone: "NEW", probability: 10 },
  { name: "Contacted", tone: "CONTACTED", probability: 20 },
  { name: "Qualified", tone: "QUALIFIED", probability: 40 },
  { name: "Proposal Sent", tone: "PROPOSAL", probability: 60 },
  { name: "Negotiation", tone: "NEGOTIATION", probability: 80 },
  { name: "Won", tone: "WON", probability: 100, isWon: true },
  { name: "Lost", tone: "LOST", probability: 0, isLost: true },
] as const;

const CALL_SUBJECTS = ["Discovery call", "Intro call", "Follow-up call", "Requirement call", "Pricing discussion", "Check-in call"];
const EMAIL_SUBJECTS = ["Sent company profile", "Shared portfolio links", "Sent proposal", "Followed up on proposal", "Shared case study", "Sent meeting summary"];
const WA_SUBJECTS = ["WhatsApp intro message", "Shared samples on WhatsApp", "WhatsApp follow-up", "Sent voice note with details"];
const MEETING_SUBJECTS = ["Zoom requirement meeting", "Google Meet demo", "Office visit", "Strategy session", "Scope walkthrough"];
const NEXT_STEPS = ["Send proposal", "Share portfolio", "Call back on Monday", "Book a demo", "Send revised quote", "Wait for budget approval", "Share contract", "Schedule kickoff"];
const OUTCOMES_BY_TYPE: Record<string, string[]> = {
  CALL: ["Connected", "No answer", "Voicemail", "Interested", "Call back later", "Meeting booked", "Not interested"],
  EMAIL: ["Replied", "Proposal requested", "Interested"],
  WHATSAPP: ["Replied", "Interested", "Call back later"],
  MEETING: ["Interested", "Proposal requested", "Meeting booked"],
};

function phoneFor(dial: string) {
  return `${dial} ${faker.string.numeric(3)} ${faker.string.numeric(3)} ${faker.string.numeric(4)}`;
}

async function main() {
  console.log("Clearing existing data…");
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.savedView.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.invoiceItem.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.attachment.deleteMany(),
    prisma.activity.deleteMany(),
    prisma.task.deleteMany(),
    prisma.milestone.deleteMany(),
    prisma.project.deleteMany(),
    prisma.proposalItem.deleteMany(),
    prisma.proposal.deleteMany(),
    prisma.deal.deleteMany(),
    prisma.lead.deleteMany(),
    prisma.contact.deleteMany(),
    prisma.company.deleteMany(),
    prisma.user.updateMany({ data: { managerId: null } }),
    prisma.user.deleteMany(),
    prisma.pipelineStage.deleteMany(),
    prisma.leadSource.deleteMany(),
    prisma.service.deleteMany(),
    prisma.currency.deleteMany(),
    prisma.lostReason.deleteMany(),
    prisma.companyProfile.deleteMany(),
  ]);

  // ── Settings ──
  await prisma.currency.createMany({
    data: [
      { code: "USD", name: "US Dollar", symbol: "$", rateToUsd: 1 },
      { code: "PKR", name: "Pakistani Rupee", symbol: "Rs", rateToUsd: 0.00357 },
      { code: "GBP", name: "British Pound", symbol: "£", rateToUsd: 1.27 },
      { code: "AED", name: "UAE Dirham", symbol: "AED", rateToUsd: 0.2723 },
    ],
  });
  const rate: Record<string, number> = { USD: 1, PKR: 0.00357, GBP: 1.27, AED: 0.2723 };
  const fromUsd = (usd: number, cur: string) => (cur === "PKR" ? round(usd / rate.PKR, 5000) : cur === "USD" ? round(usd) : round(usd / rate[cur], 50));

  await prisma.companyProfile.create({
    data: {
      id: 1,
      name: "SERPTRIX",
      tagline: "Digital Growth, Engineered.",
      email: "hello@serptrix.com",
      phone: "+92 42 3500 1122",
      website: "www.serptrix.com",
      address: "Office 4, 2nd Floor, Gulberg III, Lahore, Pakistan",
      taxNumber: "NTN 1234567-8",
      defaultCurrency: "USD",
      defaultTaxRate: 0,
      proposalPrefix: "QT",
      invoicePrefix: "INV",
      paymentTerms: "50% advance to start, 50% on delivery. Invoices are due within 14 days.",
      bankDetails: "SERPTRIX (Pvt) Ltd · Meezan Bank · IBAN PK00 MEZN 0000 0000 0000 0000 · SWIFT MEZNPKKA",
    },
  });

  const stageRows = STAGES.map((s, i) => ({
    id: id(),
    name: s.name,
    tone: s.tone,
    order: i,
    probability: s.probability,
    isWon: "isWon" in s ? s.isWon : false,
    isLost: "isLost" in s ? s.isLost : false,
  }));
  await prisma.pipelineStage.createMany({ data: stageRows });
  const stage = Object.fromEntries(stageRows.map((s) => [s.tone, s]));

  const sourceRows = SOURCES.map((name, i) => ({ id: id(), name, order: i }));
  await prisma.leadSource.createMany({ data: sourceRows });
  const serviceRows = SERVICES.map((s, i) => ({ id: id(), name: s.name, description: s.desc, defaultPrice: s.price, order: i }));
  await prisma.service.createMany({ data: serviceRows });
  await prisma.lostReason.createMany({ data: LOST_REASONS.map((name, i) => ({ name, order: i })) });

  // ── Team ──
  console.log("Creating team…");
  const passwordHash = await bcrypt.hash("Serptrix@123", 10);
  const mk = (name: string, email: string, role: "ADMIN" | "SALES_MANAGER" | "SALES_EXECUTIVE" | "PROJECT_MANAGER", title: string, extra: Partial<Prisma.UserCreateManyInput> = {}) => ({
    id: id(), name, email, role, title, passwordHash, phone: phoneFor("+92"), ...extra,
  });
  const admin = mk("Ayesha Malik", "admin@serptrix.com", "ADMIN", "Operations Director", { monthlyRevenueTarget: 0 });
  const manager = mk("Usman Tariq", "manager@serptrix.com", "SALES_MANAGER", "Head of Sales", { monthlyRevenueTarget: 60000, monthlyLeadTarget: 200 });
  const execs = [
    mk("Ali Raza", "ali@serptrix.com", "SALES_EXECUTIVE", "Business Development Executive", { monthlyRevenueTarget: 15000, dailyCallTarget: 25 }),
    mk("Hina Shah", "hina@serptrix.com", "SALES_EXECUTIVE", "Senior BDE", { monthlyRevenueTarget: 20000, dailyCallTarget: 20 }),
    mk("Bilal Ahmed", "bilal@serptrix.com", "SALES_EXECUTIVE", "Business Development Executive", { monthlyRevenueTarget: 12000, dailyCallTarget: 25 }),
    mk("Zara Iqbal", "zara@serptrix.com", "SALES_EXECUTIVE", "Upwork & Fiverr Specialist", { monthlyRevenueTarget: 10000, dailyCallTarget: 15 }),
  ];
  const pms = [
    mk("Fahad Siddiqui", "pm@serptrix.com", "PROJECT_MANAGER", "Delivery Manager"),
    mk("Maria Khan", "maria@serptrix.com", "PROJECT_MANAGER", "Project Manager, Marketing"),
  ];
  await prisma.user.createMany({ data: [admin, manager, ...execs, ...pms] });
  await prisma.user.updateMany({ where: { id: { in: execs.map((e) => e.id) } }, data: { managerId: manager.id } });
  const sellers = [...execs, manager];

  // ── Leads ──
  console.log("Creating leads…");
  type LeadRow = Prisma.LeadCreateManyInput & { id: string; createdAt: Date; ownerId: string | null; stageId: string };
  const leads: LeadRow[] = [];
  const companies: Prisma.CompanyCreateManyInput[] = [];
  const contacts: Prisma.ContactCreateManyInput[] = [];
  const deals: (Prisma.DealCreateManyInput & { id: string; value: number; currency: string })[] = [];
  const activities: Prisma.ActivityCreateManyInput[] = [];
  const tasks: Prisma.TaskCreateManyInput[] = [];

  const TOTAL = 240;
  for (let i = 0; i < TOTAL; i++) {
    // ~16 leads today, the rest spread over 150 days (denser recently)
    const daysAgo = i < 16 ? 0 : Math.floor(Math.pow(faker.number.float({ min: 0, max: 1 }), 1.6) * 150) + 1;
    const createdAt = daysAgo === 0 ? addHours(TODAY, faker.number.int({ min: 8, max: Math.max(9, NOW.getHours()) })) : atWorkHour(subDays(TODAY, daysAgo));
    const geo = weighted<(typeof COUNTRIES)[number]>([
      [COUNTRIES[0], 26], [COUNTRIES[1], 18], [COUNTRIES[2], 16], [COUNTRIES[3], 16], [COUNTRIES[4], 8], [COUNTRIES[5], 7], [COUNTRIES[6], 5], [COUNTRIES[7], 4],
    ]);
    const service = weighted<(typeof serviceRows)[number]>([
      [serviceRows[0], 30], [serviceRows[1], 20], [serviceRows[2], 12], [serviceRows[3], 10], [serviceRows[4], 10], [serviceRows[5], 8], [serviceRows[6], 10],
    ]);
    const source = weighted<(typeof sourceRows)[number]>([
      [sourceRows[0], 18], [sourceRows[1], 14], [sourceRows[2], 14], [sourceRows[3], 12], [sourceRows[4], 10], [sourceRows[5], 7], [sourceRows[6], 9], [sourceRows[7], 6], [sourceRows[8], 7], [sourceRows[9], 3],
    ]);
    // Older leads are further down the funnel
    const age = daysAgo;
    const tone =
      age === 0
        ? weighted<string>([["NEW", 80], ["CONTACTED", 20]])
        : age < 7
          ? weighted<string>([["NEW", 30], ["CONTACTED", 35], ["QUALIFIED", 20], ["PROPOSAL", 10], ["LOST", 5]])
          : age < 30
            ? weighted<string>([["NEW", 6], ["CONTACTED", 20], ["QUALIFIED", 20], ["PROPOSAL", 18], ["NEGOTIATION", 12], ["WON", 10], ["LOST", 14]])
            : weighted<string>([["CONTACTED", 8], ["QUALIFIED", 8], ["PROPOSAL", 10], ["NEGOTIATION", 8], ["WON", 30], ["LOST", 36]]);
    const owner = chance(0.06) && tone === "NEW" ? null : weighted<(typeof sellers)[number]>([[execs[0], 28], [execs[1], 28], [execs[2], 22], [execs[3], 16], [manager, 6]]);
    const zaraSource = owner?.id === execs[3].id;
    const src = zaraSource ? pick([sourceRows[4], sourceRows[5], sourceRows[4]]) : source;
    const name = faker.person.fullName();
    const companyName = chance(0.85) ? faker.company.name().replace(/,.*$/, "") : null;
    const budgetUsd = Math.max(300, round(service.defaultPrice * faker.number.float({ min: 0.5, max: 2.4 })));
    const currency = chance(0.7) ? geo.currency : "USD";
    const domain = (companyName ?? name).toLowerCase().replace(/[^a-z]/g, "").slice(0, 14) || "mail";
    const email = chance(0.92) ? `${name.split(" ")[0].toLowerCase()}@${domain}.${geo.country === "United Kingdom" ? "co.uk" : geo.country === "Pakistan" ? "pk" : "com"}` : null;
    const phone = chance(0.85) || !email ? phoneFor(geo.dial) : null;
    const priority: Priority = weighted([["LOW", 18], ["MEDIUM", 45], ["HIGH", 27], ["URGENT", 10]]);
    const stageChangedAt = age === 0 ? createdAt : addDays(createdAt, faker.number.int({ min: 0, max: Math.max(0, Math.min(age, 25)) }));
    const lead: LeadRow = {
      id: id(),
      name,
      company: companyName,
      email,
      phone,
      whatsapp: phone && chance(0.7) ? phone : null,
      country: geo.country,
      city: pick(geo.cities),
      sourceId: src.id,
      serviceId: service.id,
      budget: fromUsd(budgetUsd, currency),
      budgetCurrency: currency,
      priority,
      stageId: stage[tone].id,
      stageChangedAt,
      lostReason: tone === "LOST" ? pick(LOST_REASONS) : null,
      lostNote: tone === "LOST" && chance(0.5) ? pick(["Asked to reconnect next quarter", "Found a cheaper freelancer", "Project put on hold by their board", "Went quiet after the proposal"]) : null,
      ownerId: owner?.id ?? null,
      tags: faker.helpers.arrayElements(TAGS, faker.number.int({ min: 0, max: 2 })),
      notes: chance(0.6)
        ? pick([
            `Needs a ${service.name.toLowerCase()} partner for ${pick(INDUSTRIES).toLowerCase()} business. Wants to launch within ${faker.number.int({ min: 3, max: 12 })} weeks.`,
            `Came through ${src.name}. Decision maker is the founder. Budget is flexible for the right team.`,
            `Currently working with another agency and unhappy with results. Wants a monthly report and clear KPIs.`,
            `Asked for portfolio samples in ${pick(INDUSTRIES).toLowerCase()} before a call.`,
          ])
        : null,
      createdAt,
      updatedAt: stageChangedAt,
    };

    // Clients, contacts and deals for leads that got far enough
    if (["QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON"].includes(tone) && (tone === "WON" || chance(0.6))) {
      const companyId = id();
      const contactId = id();
      const [firstName, ...rest] = name.split(" ");
      companies.push({
        id: companyId,
        name: companyName ?? `${name} Ventures`,
        industry: pick(INDUSTRIES),
        website: `www.${domain}.com`,
        email: email ? `info@${email.split("@")[1]}` : null,
        phone,
        country: geo.country,
        city: lead.city,
        address: `${faker.location.streetAddress()}, ${lead.city}`,
        ownerId: owner?.id ?? manager.id,
        createdAt: stageChangedAt,
      });
      contacts.push({ id: contactId, firstName, lastName: rest.join(" ") || null, email, phone, whatsapp: lead.whatsapp, jobTitle: pick(["Founder", "CEO", "Marketing Manager", "Operations Head", "Director", "Co-founder"]), companyId, ownerId: owner?.id ?? manager.id, createdAt: stageChangedAt });
      lead.companyId = companyId;
      lead.contactId = contactId;
      lead.convertedAt = stageChangedAt;
      const value = fromUsd(budgetUsd * faker.number.float({ min: 0.8, max: 1.3 }), currency);
      const closed = tone === "WON";
      const wonAt = closed ? addDays(stageChangedAt, faker.number.int({ min: 0, max: 5 })) : null;
      deals.push({
        id: id(),
        title: `${companyName ?? name} – ${service.name}`,
        value,
        currency,
        probability: stage[tone].probability,
        expectedCloseDate: closed ? wonAt : addDays(TODAY, faker.number.int({ min: -5, max: 45 })),
        stageId: stage[tone].id,
        serviceId: service.id,
        companyId,
        contactId,
        leadId: lead.id,
        ownerId: owner?.id ?? manager.id,
        wonAt: wonAt && wonAt > NOW ? NOW : wonAt,
        closedAt: wonAt && wonAt > NOW ? NOW : wonAt,
        createdAt: stageChangedAt,
        updatedAt: stageChangedAt,
      });
    }
    leads.push(lead);

    // Activities for the lead
    const actorId = owner?.id ?? null;
    if (actorId) {
      const steps = { NEW: age === 0 ? 0 : 1, CONTACTED: 2, QUALIFIED: 3, PROPOSAL: 4, NEGOTIATION: 5, WON: 5, LOST: 3 }[tone] ?? 1;
      const n = steps + faker.number.int({ min: 0, max: 2 });
      for (let k = 0; k < n; k++) {
        const type: ActivityType = k === 0 ? pick(["CALL", "WHATSAPP", "EMAIL"] as const) : weighted<ActivityType>([["CALL", 40], ["EMAIL", 25], ["WHATSAPP", 20], ["MEETING", 10], ["NOTE", 5]]);
        const span = Math.max(1, Math.min(age, 40));
        const occurredAt = atWorkHour(addDays(createdAt, Math.min(age, Math.round((span * (k + 1)) / (n + 1)))));
        if (occurredAt > NOW) continue;
        const subject =
          type === "CALL" ? pick(CALL_SUBJECTS) : type === "EMAIL" ? pick(EMAIL_SUBJECTS) : type === "WHATSAPP" ? pick(WA_SUBJECTS) : type === "MEETING" ? pick(MEETING_SUBJECTS) : "Internal note";
        activities.push({
          id: id(),
          type,
          subject,
          body: type === "NOTE" ? `Client prefers ${pick(["email", "WhatsApp", "calls in the afternoon"])}. ${pick(["Budget confirmed.", "Needs approval from partner.", "Very responsive."])}` : chance(0.5) ? `Discussed ${service.name.toLowerCase()} scope, timeline and budget.` : null,
          outcome: type === "NOTE" ? null : pick(OUTCOMES_BY_TYPE[type]),
          nextStep: type === "NOTE" ? null : pick(NEXT_STEPS),
          durationMin: type === "CALL" ? faker.number.int({ min: 2, max: 35 }) : type === "MEETING" ? pick([30, 45, 60]) : null,
          occurredAt,
          userId: actorId,
          leadId: lead.id,
          companyId: lead.companyId ?? null,
          contactId: lead.contactId ?? null,
          createdAt: occurredAt,
        });
      }
      if (tone !== "NEW" && age > 0) {
        activities.push({
          id: id(), type: "STAGE_CHANGE", subject: `Stage changed to ${stage[tone].name}`, occurredAt: stageChangedAt > NOW ? NOW : stageChangedAt,
          userId: actorId, leadId: lead.id, createdAt: stageChangedAt > NOW ? NOW : stageChangedAt,
        });
      }

      // Follow-ups for open leads
      if (!["WON", "LOST"].includes(tone)) {
        const bucket = weighted<string>([["today", 30], ["overdue", 22], ["upcoming", 38], ["done", 10]]);
        const dueAt =
          bucket === "today" ? addHours(TODAY, faker.number.int({ min: 10, max: 18 })) :
          bucket === "overdue" ? atWorkHour(subDays(TODAY, faker.number.int({ min: 1, max: 6 }))) :
          bucket === "upcoming" ? atWorkHour(addDays(TODAY, faker.number.int({ min: 1, max: 14 }))) :
          atWorkHour(subDays(TODAY, faker.number.int({ min: 1, max: 5 })));
        const type: TaskType = pick(["FOLLOW_UP", "CALL", "EMAIL", "MEETING", "FOLLOW_UP"] as const);
        tasks.push({
          id: id(),
          title: `${type === "CALL" ? "Call" : type === "EMAIL" ? "Email" : type === "MEETING" ? "Meeting with" : "Follow up with"} ${name}`,
          description: chance(0.5) ? pick(NEXT_STEPS) : null,
          type,
          status: bucket === "done" ? "DONE" : "TODO",
          completedAt: bucket === "done" ? dueAt : null,
          priority,
          dueAt,
          reminderAt: addHours(dueAt, -1),
          reminderSent: dueAt < NOW,
          assigneeId: actorId,
          createdById: actorId,
          leadId: lead.id,
          createdAt: createdAt,
        });
      }
    }
  }

  // Duplicate leads (for duplicate-detection demo) — none; import screen detects against these.
  await prisma.company.createMany({ data: companies });
  await prisma.contact.createMany({ data: contacts });
  await prisma.lead.createMany({ data: leads });
  await prisma.deal.createMany({ data: deals });

  // A few extra companies with no lead (existing clients)
  const extraCompanies = Array.from({ length: 8 }, () => {
    const geo = pick(COUNTRIES);
    const n = faker.company.name().replace(/,.*$/, "");
    return { id: id(), name: n, industry: pick(INDUSTRIES), website: `www.${n.toLowerCase().replace(/[^a-z]/g, "").slice(0, 14)}.com`, country: geo.country, city: pick(geo.cities), phone: phoneFor(geo.dial), ownerId: pick(sellers).id, createdAt: subDays(TODAY, faker.number.int({ min: 120, max: 400 })) };
  });
  await prisma.company.createMany({ data: extraCompanies });
  await prisma.contact.createMany({
    data: extraCompanies.map((c) => ({ id: id(), firstName: faker.person.firstName(), lastName: faker.person.lastName(), email: `contact@${c.website.slice(4)}`, phone: c.phone, jobTitle: "Managing Director", companyId: c.id, ownerId: c.ownerId, createdAt: c.createdAt })),
  });

  // ── Proposals ──
  console.log("Creating proposals, projects and invoices…");
  const proposals: Prisma.ProposalCreateManyInput[] = [];
  const proposalItems: Prisma.ProposalItemCreateManyInput[] = [];
  const projects: Prisma.ProjectCreateManyInput[] = [];
  const milestones: Prisma.MilestoneCreateManyInput[] = [];
  const invoices: Prisma.InvoiceCreateManyInput[] = [];
  const invoiceItems: Prisma.InvoiceItemCreateManyInput[] = [];
  const payments: Prisma.PaymentCreateManyInput[] = [];
  let qn = 1001;
  let inv = 2001;

  const linesFor = (serviceId: string, total: number) => {
    const svc = serviceRows.find((s) => s.id === serviceId)!;
    const parts: { description: string; qty: number; share: number; serviceId: string | null }[] = {
      "Web Development": [
        { description: "UI/UX design (up to 8 pages)", qty: 1, share: 0.3, serviceId },
        { description: "Responsive development & CMS setup", qty: 1, share: 0.55, serviceId },
        { description: "On-page SEO setup & launch", qty: 1, share: 0.15, serviceId: serviceRows[1].id },
      ],
      SEO: [
        { description: "Technical SEO audit", qty: 1, share: 0.25, serviceId },
        { description: "Monthly SEO retainer", qty: 3, share: 0.75, serviceId },
      ],
      "Social Media Marketing": [
        { description: "Content calendar & 20 posts / month", qty: 3, share: 0.8, serviceId },
        { description: "Profile optimisation", qty: 1, share: 0.2, serviceId },
      ],
      "PPC Advertising": [
        { description: "Campaign setup & tracking", qty: 1, share: 0.3, serviceId },
        { description: "Monthly campaign management", qty: 3, share: 0.7, serviceId },
      ],
      "App Development": [
        { description: "Discovery & app design", qty: 1, share: 0.2, serviceId },
        { description: "iOS & Android development", qty: 1, share: 0.65, serviceId },
        { description: "QA, store submission & 1 month support", qty: 1, share: 0.15, serviceId },
      ],
      "Custom Software": [
        { description: "Requirements & solution architecture", qty: 1, share: 0.15, serviceId },
        { description: "Development sprints", qty: 4, share: 0.7, serviceId },
        { description: "Deployment, training & handover", qty: 1, share: 0.15, serviceId },
      ],
      Branding: [
        { description: "Logo design (3 concepts)", qty: 1, share: 0.5, serviceId },
        { description: "Brand guidelines & stationery", qty: 1, share: 0.5, serviceId },
      ],
    }[svc.name]!;
    return parts.map((p, i) => {
      const unit = Math.round((total * p.share) / p.qty);
      return { description: p.description, quantity: p.qty, unitPrice: unit, amount: unit * p.qty, order: i, serviceId: p.serviceId };
    });
  };

  const proposalDeals = deals.filter((d) => [stage.PROPOSAL.id, stage.NEGOTIATION.id, stage.WON.id].includes(d.stageId));
  for (const d of proposalDeals) {
    const lead = leads.find((l) => l.id === d.leadId)!;
    const pid = id();
    const items = linesFor(d.serviceId as string, d.value);
    const subtotal = items.reduce((a, b) => a + b.amount, 0);
    const discountValue = chance(0.4) ? pick([5, 10]) : 0;
    const discountAmount = Math.round((subtotal * discountValue) / 100);
    const taxRate = d.currency === "AED" ? 5 : d.currency === "GBP" ? 20 : 0;
    const taxAmount = Math.round(((subtotal - discountAmount) * taxRate) / 100);
    const status = d.stageId === stage.WON.id ? "ACCEPTED" : d.stageId === stage.NEGOTIATION.id ? "SENT" : pick(["SENT", "SENT", "DRAFT"] as const);
    const issueDate = (d.createdAt as Date) ?? NOW;
    proposals.push({
      id: pid,
      number: `QT-${qn++}`,
      title: d.title as string,
      status,
      currency: d.currency,
      issueDate,
      validUntil: addDays(issueDate, 30),
      discountType: "PERCENT",
      discountValue,
      taxRate,
      subtotal,
      discountAmount,
      taxAmount,
      total: subtotal - discountAmount + taxAmount,
      notes: "Thank you for considering SERPTRIX. This quote covers the scope discussed on our call.",
      terms: "50% advance to start, 50% on delivery. Prices exclude third-party costs such as hosting, plugins and ad spend.",
      sentAt: status !== "DRAFT" ? issueDate : null,
      respondedAt: status === "ACCEPTED" ? (d.wonAt as Date) : null,
      companyId: d.companyId,
      contactId: d.contactId,
      dealId: d.id,
      leadId: lead.id,
      createdById: d.ownerId,
      createdAt: issueDate,
    });
    items.forEach((it) => proposalItems.push({ id: id(), proposalId: pid, ...it }));

    // Projects + invoices for won deals
    if (d.stageId === stage.WON.id) {
      const won = (d.wonAt as Date) ?? NOW;
      const svcName = serviceRows.find((s) => s.id === d.serviceId)!.name;
      const marketing = ["SEO", "Social Media Marketing", "PPC Advertising"].includes(svcName);
      const daysSince = Math.max(0, Math.round((NOW.getTime() - won.getTime()) / 86400000));
      const status = daysSince > 70 ? (chance(0.85) ? "COMPLETED" : "ON_HOLD") : daysSince < 4 ? "NOT_STARTED" : "IN_PROGRESS";
      const projectId = id();
      projects.push({
        id: projectId,
        name: d.title as string,
        description: `Delivery of ${svcName.toLowerCase()} for ${companies.find((c) => c.id === d.companyId)?.name}.`,
        status,
        startDate: addDays(won, 2),
        deadline: addDays(won, marketing ? 90 : svcName === "Branding" ? 30 : svcName === "Web Development" ? 45 : 100),
        budget: d.value,
        currency: d.currency,
        companyId: d.companyId,
        dealId: d.id,
        managerId: marketing ? pms[1].id : pms[0].id,
        createdAt: won,
      });
      const msTitles = marketing
        ? ["Onboarding & audit", "Strategy approved", "Month 1 report", "Month 2 report", "Month 3 report"]
        : svcName === "Branding"
          ? ["Brief & moodboard", "Logo concepts", "Final identity", "Brand guidelines"]
          : ["Kickoff & requirements", "Design approved", "Development complete", "QA & UAT", "Launch"];
      const span = (marketing ? 90 : 60) / msTitles.length;
      msTitles.forEach((t, mi) => {
        const due = addDays(won, Math.round(span * (mi + 1)));
        const completed = status === "COMPLETED" || due < subDays(NOW, 2);
        milestones.push({ id: id(), projectId, title: t, dueDate: due, completed, completedAt: completed ? due : null, order: mi });
        // project tasks
        const taskCount = faker.number.int({ min: 1, max: 3 });
        for (let ti = 0; ti < taskCount; ti++) {
          const tDue = addDays(due, -faker.number.int({ min: 0, max: Math.max(1, Math.round(span) - 1) }));
          const done = completed || (tDue < NOW && chance(0.6));
          tasks.push({
            id: id(),
            title: pick(marketing
              ? ["Keyword research", "Publish 4 blog posts", "Build 10 backlinks", "Prepare monthly report", "Schedule social posts", "Set up conversion tracking", "A/B test ad copy"]
              : ["Wireframes", "Homepage design", "Set up staging server", "Build CMS templates", "Integrate payment gateway", "Cross-browser testing", "Content upload", "Speed optimisation", "Client training session"]),
            type: "TODO",
            status: done ? "DONE" : tDue < addDays(NOW, 5) ? pick(["IN_PROGRESS", "TODO"] as const) : "TODO",
            completedAt: done ? tDue : null,
            priority: pick(["MEDIUM", "HIGH", "LOW"] as const),
            dueAt: atWorkHour(tDue),
            reminderSent: true,
            assigneeId: marketing ? pms[1].id : pms[0].id,
            createdById: marketing ? pms[1].id : pms[0].id,
            projectId,
            createdAt: won,
          });
        }
      });

      // Invoices: advance (50%) + final (50%) for older projects
      const total = subtotal - discountAmount + taxAmount;
      const makeInvoice = (label: string, share: number, issue: Date, payState: "paid" | "partial" | "unpaid") => {
        const iid = id();
        const amount = Math.round(total * share);
        const sub = Math.round(subtotal * share);
        const disc = Math.round(discountAmount * share);
        const tax = amount - (sub - disc);
        const due = addDays(issue, 14);
        const paid = payState === "paid" ? amount : payState === "partial" ? Math.round(amount * pick([0.3, 0.4, 0.5])) : 0;
        invoices.push({
          id: iid,
          number: `INV-${inv++}`,
          status: payState === "paid" ? "PAID" : payState === "partial" ? "PARTIAL" : "SENT",
          currency: d.currency,
          issueDate: issue,
          dueDate: due,
          discountType: "PERCENT",
          discountValue,
          taxRate,
          subtotal: sub,
          discountAmount: disc,
          taxAmount: tax,
          total: amount,
          amountPaid: paid,
          notes: `${label} for ${d.title}.`,
          companyId: d.companyId,
          proposalId: pid,
          projectId,
          dealId: d.id,
          createdById: admin.id,
          sentAt: issue,
          createdAt: issue,
        });
        items.forEach((it, ix) =>
          invoiceItems.push({ id: id(), invoiceId: iid, description: `${it.description} (${Math.round(share * 100)}%)`, quantity: it.quantity, unitPrice: Math.round(it.unitPrice * share), amount: Math.round(it.unitPrice * share) * it.quantity, order: ix }),
        );
        if (paid > 0) {
          const pDate = addDays(issue, faker.number.int({ min: 1, max: 12 }));
          payments.push({ id: id(), invoiceId: iid, amount: paid, method: pick(["BANK_TRANSFER", "WISE", "PAYONEER", "PAYPAL", "CARD"] as const), paidAt: pDate > NOW ? NOW : pDate, reference: `TXN-${faker.string.alphanumeric(8).toUpperCase()}`, recordedById: admin.id });
        }
      };
      makeInvoice("Advance payment (50%)", 0.5, addDays(won, 1), daysSince > 20 ? "paid" : weighted([["paid", 50], ["partial", 20], ["unpaid", 30]]));
      if (status === "COMPLETED" || daysSince > 45) {
        makeInvoice("Final payment (50%)", 0.5, addDays(won, Math.min(daysSince - 2, marketing ? 60 : 45)), weighted([["paid", 55], ["partial", 20], ["unpaid", 25]]));
      }
    }
  }
  await prisma.proposal.createMany({ data: proposals });
  await prisma.proposalItem.createMany({ data: proposalItems });
  await prisma.project.createMany({ data: projects });
  await prisma.milestone.createMany({ data: milestones });
  await prisma.invoice.createMany({ data: invoices });
  await prisma.invoiceItem.createMany({ data: invoiceItems });
  await prisma.payment.createMany({ data: payments });

  // Today's activity for each exec (so daily targets show progress)
  for (const e of execs) {
    const mine = leads.filter((l) => l.ownerId === e.id && !["WON", "LOST"].includes(stageRows.find((s) => s.id === l.stageId)!.tone));
    const n = faker.number.int({ min: 6, max: 18 });
    for (let k = 0; k < n && mine.length; k++) {
      const l = pick(mine);
      const type = weighted<ActivityType>([["CALL", 60], ["WHATSAPP", 20], ["EMAIL", 20]]);
      const occurredAt = addHours(TODAY, faker.number.float({ min: 9, max: Math.max(9.5, NOW.getHours() + NOW.getMinutes() / 60 - 0.1) }));
      if (occurredAt > NOW) continue;
      activities.push({
        id: id(), type, subject: type === "CALL" ? pick(CALL_SUBJECTS) : type === "EMAIL" ? pick(EMAIL_SUBJECTS) : pick(WA_SUBJECTS),
        outcome: pick(OUTCOMES_BY_TYPE[type]), nextStep: pick(NEXT_STEPS), durationMin: type === "CALL" ? faker.number.int({ min: 1, max: 20 }) : null,
        occurredAt, userId: e.id, leadId: l.id, createdAt: occurredAt,
      });
    }
  }

  // Recurring and team tasks
  tasks.push(
    { id: id(), title: "Weekly pipeline review", description: "Review stuck deals and reassign cold leads.", type: "MEETING", status: "TODO", priority: "HIGH", dueAt: addHours(addDays(TODAY, (8 - TODAY.getDay()) % 7 || 7), 11), recurrence: "WEEKLY", assigneeId: manager.id, createdById: manager.id, createdAt: subDays(NOW, 30) },
    { id: id(), title: "Daily Upwork proposals (5)", type: "TODO", status: "TODO", priority: "MEDIUM", dueAt: addHours(TODAY, 17), recurrence: "DAILY", assigneeId: execs[3].id, createdById: manager.id, createdAt: subDays(NOW, 20) },
    { id: id(), title: "Monthly client reports", type: "TODO", status: "TODO", priority: "HIGH", dueAt: addHours(addDays(TODAY, 9), 12), recurrence: "MONTHLY", assigneeId: pms[1].id, createdById: pms[1].id, createdAt: subDays(NOW, 40) },
    { id: id(), title: "Send overdue invoice reminders", type: "EMAIL", status: "TODO", priority: "HIGH", dueAt: addHours(TODAY, 15), recurrence: "WEEKLY", assigneeId: admin.id, createdById: admin.id, createdAt: subDays(NOW, 14) },
  );

  await prisma.activity.createMany({ data: activities });
  await prisma.task.createMany({ data: tasks });

  // Notifications
  const notes: Prisma.NotificationCreateManyInput[] = [];
  for (const e of execs) {
    const recent = leads.filter((l) => l.ownerId === e.id).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 3);
    recent.forEach((l, i) => notes.push({ id: id(), userId: e.id, type: "LEAD_ASSIGNED", title: `New lead assigned: ${l.name}`, body: l.company ?? undefined, link: `/leads/${l.id}`, createdAt: subDays(NOW, i), readAt: i > 0 ? NOW : null }));
  }
  const wonDeals = deals.filter((d) => d.stageId === stage.WON.id).sort((a, b) => +(b.wonAt as Date) - +(a.wonAt as Date)).slice(0, 4);
  for (const d of wonDeals) {
    for (const u of [admin, manager]) notes.push({ id: id(), userId: u.id, type: "DEAL_WON", title: `Deal won: ${d.title}`, link: `/deals/${d.id}`, createdAt: (d.wonAt as Date) ?? NOW });
  }
  await prisma.notification.createMany({ data: notes });

  await prisma.savedView.createMany({
    data: [
      { id: id(), name: "Hot leads", module: "leads", filters: { priority: "URGENT" }, shared: true, userId: manager.id },
      { id: id(), name: "Upwork & Fiverr", module: "leads", filters: { source: `${sourceRows[4].id}` }, shared: true, userId: manager.id },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, action: "UPDATE", entity: "Settings", summary: "Updated company profile", createdAt: subDays(NOW, 10) },
      { userId: manager.id, action: "IMPORT", entity: "Lead", summary: "Imported 42 leads from CSV", createdAt: subDays(NOW, 6) },
      { userId: admin.id, action: "CREATE", entity: "User", summary: "Added Zara Iqbal as Sales Executive", createdAt: subDays(NOW, 60) },
    ],
  });

  console.log(
    `Seeded: ${leads.length} leads, ${companies.length + extraCompanies.length} companies, ${deals.length} deals, ${proposals.length} proposals, ${projects.length} projects, ${invoices.length} invoices, ${activities.length} activities, ${tasks.length} tasks.`,
  );
  console.log("Sign in with admin@serptrix.com / Serptrix@123 (see README for the other roles).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
