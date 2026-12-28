/* Settings every installation starts with. Used by the demo seed and by scripts/setup-production.ts. */

export const SERVICES = [
  { name: "Web Development", price: 2500, desc: "Custom websites, WordPress, Shopify and headless builds" },
  { name: "SEO", price: 800, desc: "Technical, on-page and off-page SEO retainers" },
  { name: "Social Media Marketing", price: 600, desc: "Content, community and paid social management" },
  { name: "PPC Advertising", price: 700, desc: "Google Ads and Meta Ads campaign management" },
  { name: "App Development", price: 9000, desc: "iOS, Android and cross-platform apps" },
  { name: "Custom Software", price: 15000, desc: "Bespoke business software, CRMs, portals and integrations" },
  { name: "Branding", price: 1500, desc: "Logo, identity and brand guidelines" },
];

export const SOURCES = ["Website", "Facebook Ads", "Google Ads", "LinkedIn", "Upwork", "Fiverr", "Referral", "Cold Call", "Cold Email", "Other"];
export const LOST_REASONS = ["Budget too low", "Chose a competitor", "No response", "Timing not right", "Not a good fit", "Went in-house", "Other"];

export const STAGES = [
  { name: "New", tone: "NEW", probability: 10 },
  { name: "Contacted", tone: "CONTACTED", probability: 20 },
  { name: "Qualified", tone: "QUALIFIED", probability: 40 },
  { name: "Proposal Sent", tone: "PROPOSAL", probability: 60 },
  { name: "Negotiation", tone: "NEGOTIATION", probability: 80 },
  { name: "Won", tone: "WON", probability: 100, isWon: true },
  { name: "Lost", tone: "LOST", probability: 0, isLost: true },
] as const;

export const CURRENCIES = [
  { code: "USD", name: "US Dollar", symbol: "$", rateToUsd: 1 },
  { code: "PKR", name: "Pakistani Rupee", symbol: "Rs", rateToUsd: 0.00357 },
  { code: "GBP", name: "British Pound", symbol: "£", rateToUsd: 1.27 },
  { code: "AED", name: "UAE Dirham", symbol: "AED", rateToUsd: 0.2723 },
];
