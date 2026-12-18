export const PROJECTS = [
  { slug: "lindenhof", name: "Lindenhof", client: "Lindenhof Property Management", title: "Email module for tenant requests", detail: "Email module · Pilot", industry: "Property management", phase: "Pilot", phaseNote: "week 2 of 4", pct: 25, open: true },
  { slug: "nordwerk", name: "Nordwerk Energy", client: "Nordwerk Energy", title: "Voice agent for the outage hotline", detail: "Outage hotline voice agent · Rollout", industry: "Energy", phase: "Rollout", phaseNote: "live in 2 of 5 regions", pct: 50, open: false },
  { slug: "alpenrose", name: "Alpenrose Hotels", client: "Alpenrose Hotels", title: "Booking requests by chat and email", detail: "Booking requests · Analysis", industry: "Hospitality", phase: "Analysis", phaseNote: "workshop done", pct: 25, open: true },
  { slug: "keller", name: "Keller Fittings", client: "Keller Fittings", title: "Order intake straight into the ERP", detail: "Order intake into the ERP · Operation", industry: "Industry", phase: "Operation", phaseNote: "running since October", pct: 75, open: false },
  { slug: "hansen", name: "Hansen & Berg", client: "Hansen & Berg Tax Advisors", title: "Document intake for client receipts", detail: "Document intake · Pilot", industry: "Tax advisory", phase: "Pilot", phaseNote: "week 1 of 4", pct: 25, open: false },
] as const;

export const TEAM = [
  { slug: "tom", name: "Tom", agent: "Claude Code", role: "Sorting emails", doing: "Writing the sorting rules", status: "In progress", color: "#5B6B82", task: "Sort incoming tenant emails" },
  { slug: "sara", name: "Sara", agent: "OpenCode", role: "Reply drafts", doing: "Waiting for your answer", status: "Needs input", color: "#8A6A4F", task: "Reply drafts from the knowledge base" },
  { slug: "lena", name: "Lena", agent: "Grok Build", role: "Inbox and tests", doing: "Waiting for the next task", status: "Done", color: "#1E4954", task: "Connect the shared inbox" },
] as const;

export const PROJECT_TASKS: Record<string, { title: string; person: string; agent: string; status: string; note?: string }[]> = {
  lindenhof: [
    { title: "Connect the shared inbox", person: "Lena", agent: "Grok Build", status: "Done" },
    { title: "Sort incoming tenant emails", person: "Tom", agent: "Claude Code", status: "In progress", note: "Writing the sorting rules" },
    { title: "Reply drafts from the knowledge base", person: "Sara", agent: "OpenCode", status: "Needs input", note: "Draft or forward repair requests?" },
    { title: "Test with 50 real tenant emails", person: "Lena", agent: "no agent", status: "Up next" },
  ],
  nordwerk: [
    { title: "Connect the phone system", person: "Lena", agent: "Grok Build", status: "Done" },
    { title: "Call script with AI disclosure", person: "Sara", agent: "OpenCode", status: "Done" },
    { title: "Look up outages by postcode", person: "Tom", agent: "Claude Code", status: "In progress", note: "Calling the grid status API" },
    { title: "Load test with 200 parallel calls", person: "Lena", agent: "no agent", status: "Up next" },
  ],
  alpenrose: [
    { title: "Workshop: map booking questions", person: "Sara", agent: "no agent", status: "Done" },
    { title: "Cluster 3 years of guest emails", person: "Lena", agent: "Grok Build", status: "In progress", note: "Grouping 4,100 emails by topic" },
    { title: "Connect the hotel software", person: "Tom", agent: "Claude Code", status: "Needs input", note: "Which test property can we use?" },
    { title: "Pilot chat on the website", person: "Sara", agent: "OpenCode", status: "Up next" },
  ],
  keller: [
    { title: "Read PDF and email orders", person: "Tom", agent: "Claude Code", status: "Done" },
    { title: "Match items to ERP numbers", person: "Lena", agent: "Grok Build", status: "Done" },
    { title: "Post orders into the ERP", person: "Sara", agent: "OpenCode", status: "Done" },
    { title: "Weekly accuracy report", person: "Tom", agent: "Claude Code", status: "In progress", note: "Comparing 312 orders" },
  ],
  hansen: [
    { title: "Data processing agreement signed", person: "Sara", agent: "no agent", status: "Done" },
    { title: "Sort incoming receipts", person: "Lena", agent: "Grok Build", status: "In progress", note: "Tagging 86 receipts" },
    { title: "Extract invoice data", person: "Tom", agent: "Claude Code", status: "Up next" },
    { title: "Upload page for clients", person: "Sara", agent: "OpenCode", status: "Up next" },
  ],
};

const HASH_PATH: Record<string, string> = {
  Main: "/",
  Projekte: "/projects",
  Projekt: "/projects/lindenhof",
  Aufgabe: "/tasks",
  Kunde: "/client-portal",
  Rollen: "/access",
  Mobil: "/",
};

export function hashToPath(hash: string) {
  const [name, rest] = hash.replace(/^#/, "").split("#");
  const path = HASH_PATH[name];
  if (!path) return "";
  return rest ? `${path}#${rest}` : path;
}

export function projectBySlug(slug: string) {
  return PROJECTS.find((project) => project.slug === slug);
}

export function personBySlug(slug: string) {
  return TEAM.find((person) => person.slug === slug);
}

export function slugFromLabel(label: string) {
  const text = label.replace(/\s+/g, " ").trim().toLowerCase();
  if (text.includes("lindenhof")) return "lindenhof";
  if (text.includes("nordwerk")) return "nordwerk";
  if (text.includes("alpenrose")) return "alpenrose";
  if (text.includes("keller")) return "keller";
  if (text.includes("hansen")) return "hansen";
  return "";
}

export function designPage(pathname: string) {
  if (pathname === "/" || pathname === "") return "Main";
  if (pathname === "/projects") return "Projekte";
  if (pathname === "/projects/lindenhof") return "Projekt";
  if (pathname === "/tasks") return "Aufgabe";
  if (pathname === "/client-portal") return "Kunde";
  if (pathname === "/access") return "Rollen";
  return "";
}

export function extraKind(pathname: string) {
  if (pathname === "/reports") return "reports";
  if (pathname === "/team") return "team";
  if (pathname.startsWith("/team/")) return "person";
  if (pathname.startsWith("/projects/") && pathname !== "/projects/lindenhof") return "project";
  return "";
}

export function destinationFor(href: string, text: string, client = "") {
  const raw = href.trim();
  const label = `${text} ${client}`.replace(/\s+/g, " ").trim();
  const file = raw.match(/^(?:\.\/)?([A-Za-z0-9_-]+)\.dc\.html(?:#(.*))?$/);
  const path = file ? HASH_PATH[file[1]] || "" : raw.split("#")[0];
  const hash = file?.[2] || (raw.includes("#") ? raw.split("#")[1] : "");

  // A task card links to its own task; its text also names the person.
  if (raw.startsWith("/tasks?")) return raw;
  if (/^reports/i.test(text.trim())) return "/reports";
  if (/all agents/i.test(text)) return "/team";
  if (/Tom/.test(text) && /Claude Code/.test(text)) return "/team/tom";
  if (/Sara/.test(text) && /OpenCode/.test(text)) return "/team/sara";
  if (/Lena/.test(text) && /Grok Build/.test(text)) return "/team/lena";

  const slug = slugFromLabel(label);
  if (slug && (path === "/projects" || path === "/projects/lindenhof" || file?.[1] === "Projekte" || file?.[1] === "Projekt" || raw === "/projects" || raw.startsWith("/projects/"))) {
    return `/projects/${slug}${hash ? `#${hash}` : ""}`;
  }
  if (path === "/projects/lindenhof" && hash === "agents") return "/team";
  if (path) return hash && path === "/projects/lindenhof" ? `${path}#${hash}` : path;
  if (raw.startsWith("/")) return raw;
  return "";
}
