"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { onlineText } from "@/lib/board";
import { PROJECT_TASKS, PROJECTS as PROJECT_DATA, personBySlug, projectBySlug } from "@/lib/quorum-routes";

type Tab = "overview" | "projects" | "tasks" | "team";

const PROJECTS = PROJECT_DATA.map((project) => ({
  name: project.client,
  detail: project.detail,
  pct: project.pct,
  open: project.open,
  href: `/projects/${project.slug}`,
}));

function tabFromPath(pathname: string): Tab {
  if (pathname.startsWith("/projects")) return "projects";
  if (pathname.startsWith("/tasks")) return "tasks";
  if (pathname.startsWith("/team")) return "team";
  return "overview";
}

const FEED = [
  ["13:48", "OpenCode asks Sara: forward repair requests or draft a reply?"],
  ["13:46", "Claude Code (Tom): “Writing the sorting rules”"],
  ["13:44", "Alpenrose Hotels · Tom asks: which test property can we use?"],
  ["13:41", "Nordwerk Energy · Voice agent answered 38 outage calls in the last hour"],
  ["13:30", "Grok Build (Lena) finished “Connect the shared inbox”"],
  ["13:05", "Client request received from Lindenhof Property Management"],
];

export function QuorumMobile({ answered, onAnswer, pathname = "/", online = 0 }: { answered: boolean; onAnswer: (text: string) => void; pathname?: string; online?: number }) {
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab = picked ?? tabFromPath(pathname);
  const [menu, setMenu] = useState(false);
  const [quo, setQuo] = useState(false);
  const [own, setOwn] = useState(false);
  const [ownText, setOwnText] = useState("");
  const [allActivity, setAllActivity] = useState(false);
  const [ask, setAsk] = useState("");
  const [quoTopic, setQuoTopic] = useState("Where are we stuck?");

  useEffect(() => {
    if (!menu && !quo) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenu(false);
      setQuo(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, quo]);

  function answer(text: string) {
    const value = text.trim();
    if (!value) return;
    onAnswer(value);
    setOwn(false);
    setOwnText("");
  }

  return (
    <div style={{ minHeight: "100dvh", background: "#F4F4F3", color: "#18181B", fontFamily: "var(--font-inter), Inter, system-ui, sans-serif", display: "flex", flexDirection: "column" }}>
      <header style={{ height: 56, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", background: "#F4F4F3", borderBottom: "1px solid #E4E4E2", position: "sticky", top: 0, zIndex: 2 }}>
        <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.5px" }}>Quorum</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "#5F6168", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: online ? "#3F8A5C" : "#C9CCCF" }} />
            {onlineText(online)}
          </span>
          <button type="button" aria-label="Menu" onClick={() => setMenu(true)} style={{ width: 44, height: 44, border: 0, background: "transparent", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#18181B" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: tab === "overview" ? "20px 16px 16px" : "16px", display: "flex", flexDirection: "column", gap: tab === "overview" ? 18 : 14 }}>
        {pathname.startsWith("/projects/") ? <MobileProject slug={pathname.split("/")[2] || ""} answered={answered} /> : null}
        {pathname.startsWith("/team/") ? <MobilePerson slug={pathname.split("/")[2] || ""} answered={answered} /> : null}
        {pathname === "/reports" ? <MobileReports /> : null}
        {pathname === "/team" ? <TeamCard answered={answered} /> : null}
        {!pathname.startsWith("/projects/") && !pathname.startsWith("/team") && pathname !== "/reports" && tab === "overview" ? (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 13, color: "#5F6168" }}>Friday, 18 December</div>
              <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15, fontWeight: 800, letterSpacing: "-0.8px" }}>
                Good afternoon, Sara.
                <br />
                <span style={{ color: "#5F6168" }}>{answered ? "Everything is moving again." : "A question is waiting for you."}</span>
              </h1>
            </div>

            <section style={{ background: "#FFFFFF", border: answered ? "1.5px solid #3F8A5C" : "1.5px solid #C9963B", borderRadius: 20, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#DDE3EA", color: "#1F3A4D", fontSize: 13, fontWeight: 600, padding: "5px 10px", borderRadius: 999 }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#1F3A4D" }} />
                  {answered ? "Answer sent" : "Needs you now"}
                </span>
                <span style={{ fontSize: 12, color: "#5F6168" }}>2 min ago</span>
              </div>
              <div style={{ fontSize: 12, color: "#5F6168" }}>OpenCode · Reply drafts</div>
              <h2 style={{ margin: 0, fontSize: 20, lineHeight: 1.25, fontWeight: 700, letterSpacing: "-0.3px" }}>Repair requests: write a reply draft or just forward them to the caretaker?</h2>
              {answered ? (
                <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#24513A" }}>Sent. OpenCode is continuing.</p>
              ) : (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <button type="button" onClick={() => answer("Write a reply draft")} style={{ height: 48, border: 0, borderRadius: 14, background: "#18181B", color: "#FFFFFF", fontSize: 15, fontWeight: 600 }}>Write a reply draft</button>
                    <button type="button" onClick={() => answer("Just forward to the caretaker")} style={{ height: 48, border: 0, borderRadius: 14, background: "#EDEDEC", color: "#18181B", fontSize: 15, fontWeight: 600 }}>Just forward to the caretaker</button>
                  </div>
                  {own ? (
                    <form onSubmit={(event) => { event.preventDefault(); answer(ownText); }} style={{ display: "flex", gap: 8 }}>
                      <label htmlFor="mobile-own" style={{ position: "absolute", left: -9999 }}>Your own answer</label>
                      <input id="mobile-own" value={ownText} onChange={(event) => setOwnText(event.target.value)} placeholder="Or write your own answer …" style={{ flex: 1, minWidth: 0, height: 44, border: "1px solid #E4E4E2", borderRadius: 12, padding: "0 12px", font: "inherit", fontSize: 15 }} />
                      <button type="submit" style={{ height: 44, padding: "0 14px", border: 0, borderRadius: 12, background: "#18181B", color: "#fff", fontWeight: 600 }}>Send</button>
                    </form>
                  ) : null}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button type="button" onClick={() => setOwn(true)} style={{ border: 0, background: "transparent", color: "#1F4D5C", fontSize: 14, fontWeight: 600, padding: "10px 0" }}>Your own answer …</button>
                    <button type="button" onClick={() => setMenu(true)} style={{ border: 0, background: "transparent", color: "#1F4D5C", fontSize: 14, fontWeight: 600, padding: "10px 0", display: "flex", alignItems: "center", gap: 6 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10 21h4" /></svg>
                      Ping the team
                    </button>
                  </div>
                </>
              )}
            </section>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label htmlFor="mobile-ask" style={{ position: "absolute", left: -9999 }}>Ask the project manager</label>
              <form onSubmit={(event) => { event.preventDefault(); const q = ask.trim(); if (!q) return; setQuoTopic(q); setAsk(""); setQuo(true); }} style={{ display: "flex", alignItems: "center", gap: 8, background: "#FFFFFF", border: "1px solid #E4E4E2", borderRadius: 16, padding: "6px 6px 6px 14px" }}>
                <input id="mobile-ask" value={ask} onChange={(event) => setAsk(event.target.value)} placeholder="Ask Quo: who is working on what?" style={{ flex: 1, minWidth: 0, border: 0, outline: 0, fontFamily: "inherit", fontSize: 15, background: "transparent", color: "#18181B" }} />
                <button type="submit" style={{ height: 40, padding: "0 16px", border: 0, borderRadius: 12, background: "#18181B", color: "#FFFFFF", fontSize: 14, fontWeight: 600 }}>Ask</button>
              </form>
              <div style={{ display: "flex", gap: 8, overflowX: "auto", marginRight: -16, paddingRight: 16 }}>
                {["Where are we stuck?", "Who is working on what?", "Lindenhof status"].map((label) => (
                  <button type="button" key={label} onClick={() => { setQuoTopic(label); setQuo(true); }} style={{ flexShrink: 0, height: 36, padding: "0 14px", border: "1px solid #E4E4E2", borderRadius: 999, background: "#FFFFFF", fontSize: 13, color: "#18181B" }}>{label}</button>
                ))}
              </div>
            </div>

            <ProjectsCard answered={answered} onOpen={() => setPicked("projects")} />
            <TeamCard answered={answered} />
            <ActivityCard all={allActivity} onAll={() => setAllActivity(true)} answered={answered} />
          </>
        ) : null}

        {!pathname.startsWith("/projects/") && tab === "projects" ? <ProjectsCard answered={answered} onOpen={() => setPicked("projects")} full /> : null}
        {tab === "tasks" && !pathname.startsWith("/projects/") ? <TasksCard answered={answered} onAnswer={answer} /> : null}
        {tab === "team" && pathname === "/team" ? null : tab === "team" && !pathname.startsWith("/team/") ? <TeamCard answered={answered} /> : null}
      </main>

      <nav aria-label="Main" style={{ height: 76, flexShrink: 0, background: "#FFFFFF", borderTop: "1px solid #E4E4E2", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", alignItems: "center", padding: "0 6px 10px", position: "sticky", bottom: 0 }}>
        <NavButton label="Overview" active={tab === "overview"} onClick={() => setPicked("overview")} icon={<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />} />
        <NavButton label="Projects" active={tab === "projects"} onClick={() => setPicked("projects")} icon={<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /></>} />
        <button type="button" aria-label="Ask Quo" onClick={() => { setQuoTopic("Who is working on what?"); setQuo(true); }} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600, color: "#18181B", border: 0, background: "transparent" }}>
          <span style={{ width: 48, height: 48, borderRadius: 16, background: "#18181B", display: "flex", alignItems: "center", justifyContent: "center", marginTop: -14 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          </span>
          Ask Quo
        </button>
        <NavButton label="Tasks" active={tab === "tasks"} onClick={() => setPicked("tasks")} icon={<><path d="M9 11l3 3 8-8" /><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" /></>} />
        <NavButton label="Team" active={tab === "team"} onClick={() => setPicked("team")} icon={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></>} />
      </nav>

      {menu ? (
        <Sheet title="Menu" onClose={() => setMenu(false)}>
          <p style={{ margin: 0, fontSize: 14, color: "#5F6168" }}>Lindenhof Property Management · Email module</p>
          <button type="button" onClick={() => { setMenu(false); setPicked("projects"); }} style={sheetBtn}>All projects</button>
          <button type="button" onClick={() => { setMenu(false); setPicked("tasks"); }} style={sheetBtn}>Lindenhof tasks</button>
          <button type="button" onClick={() => { setMenu(false); setPicked("team"); }} style={sheetBtn}>Team and agents</button>
        </Sheet>
      ) : null}

      {quo ? (
        <Sheet title="Ask Quo" onClose={() => setQuo(false)}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{quoTopic}</p>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: "#5F6168" }}>{quoAnswer(quoTopic, answered)}</p>
        </Sheet>
      ) : null}
    </div>
  );
}

const sheetBtn = { height: 44, border: "1px solid #E4E4E2", borderRadius: 12, background: "#fff", fontSize: 14, fontWeight: 600, textAlign: "left" as const, padding: "0 14px" };

function quoAnswer(topic: string, answered: boolean) {
  const q = topic.toLowerCase();
  if (q.includes("stuck")) return answered ? "Nothing is waiting on a person right now. The reply drafts are moving again." : "Reply drafts are waiting for Sara: write a draft, or forward repair requests to the caretaker.";
  if (q.includes("lindenhof")) return answered ? "1 of 4 tasks done. Sorting is running, and the reply drafts are moving again." : "1 of 4 tasks done. Sorting is running, and the reply drafts wait for Sara.";
  if (q.includes("working") || q.includes("who is")) return answered ? "Tom is writing the sorting rules with Claude Code. Sara is continuing with your answer. Lena is free for the next task." : "Tom is writing the sorting rules with Claude Code. Sara is waiting on the repair-request question. Lena is free for the next task.";
  return "I don't know that yet – try 'Where are we stuck?'";
}

function NavButton({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon: ReactNode }) {
  return (
    <button type="button" onClick={onClick} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, fontSize: 11, fontWeight: active ? 600 : 400, color: active ? "#18181B" : "#5F6168", border: 0, background: "transparent", paddingTop: 10 }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
      {label}
    </button>
  );
}

function ProjectsCard({ answered, onOpen, full }: { answered: boolean; onOpen: () => void; full?: boolean }) {
  const openCount = answered ? 1 : 2;
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{full ? "Projects" : "Your projects"}</h2>
        <span style={{ fontSize: 12, color: "#5F6168" }}>5 active · {openCount} open</span>
      </div>
      {PROJECTS.map((project) => (
        <Link href={project.href} key={project.name} style={{ display: "flex", flexDirection: "column", gap: 6, padding: "11px 0", borderTop: "1px solid #EDEDEC", textAlign: "left", color: "#18181B", width: "100%", textDecoration: "none" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: project.open && !(answered && project.href === "/projects/lindenhof") ? "#C9963B" : "transparent" }} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600 }}>{project.name}</span>
            <span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{project.pct}%</span>
          </span>
          <span style={{ fontSize: 12, color: "#5F6168", paddingLeft: 16 }}>{project.detail}</span>
          <span style={{ height: 5, borderRadius: 3, background: "#EDEDEC", marginLeft: 16, overflow: "hidden", display: "block" }}>
            <span style={{ display: "block", height: "100%", borderRadius: 3, background: "#1F4D5C", width: `${project.pct}%` }} />
          </span>
        </Link>
      ))}
      {full ? null : (
        <button type="button" onClick={onOpen} style={{ display: "block", paddingTop: 10, border: 0, background: "transparent", color: "#1F4D5C", fontSize: 14, fontWeight: 600 }}>All projects and tasks →</button>
      )}
    </section>
  );
}

function TeamCard({ answered }: { answered: boolean }) {
  const rows = [
    ["T", "#4B5D73", "Tom", "Claude Code", "Writing the sorting rules", "In progress", "#DDE3EA", "#1F3A4D", "/team/tom"],
    ["S", "#8A5A3C", "Sara", "OpenCode", answered ? "Continuing with your answer" : "Waiting for your answer", answered ? "In progress" : "Needs input", answered ? "#DDE3EA" : "#F6E7CC", answered ? "#1F3A4D" : "#6B4A12", "/team/sara"],
    ["L", "#2F5D50", "Lena", "Grok Build", "Waiting for the next task", "Done", "#DCE9E1", "#24513A", "/team/lena"],
  ] as const;
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16 }}>
      <h2 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700 }}>Team and their agents</h2>
      {rows.map(([initial, color, name, agent, doing, status, bg, fg, href]) => (
        <Link href={href} key={name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid #EDEDEC", color: "#18181B", textDecoration: "none" }}>
          <span style={{ width: 40, height: 40, borderRadius: "50%", flexShrink: 0, background: color, color: "#FFFFFF", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{initial}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{name} <span style={{ fontWeight: 400, color: "#5F6168", fontSize: 13 }}>· {agent}</span></div>
            <div style={{ fontSize: 13, color: "#5F6168", marginTop: 2 }}>{doing}</div>
          </div>
          <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 9px", borderRadius: 999, whiteSpace: "nowrap", background: bg, color: fg }}>{status}</span>
        </Link>
      ))}
    </section>
  );
}

function ActivityCard({ all, onAll, answered }: { all: boolean; onAll: () => void; answered: boolean }) {
  const rows = answered ? [["13:50", "Sara answered: answer sent to OpenCode"], ...FEED] : FEED;
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16 }}>
      <h2 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#3F8A5C" }} />
        Live activity
      </h2>
      {(all ? rows : rows.slice(0, 3)).map(([time, text]) => (
        <div key={time + text} style={{ display: "flex", gap: 12, padding: "10px 0", borderTop: "1px solid #EDEDEC" }}>
          <span style={{ fontSize: 12, color: "#5F6168", fontVariantNumeric: "tabular-nums", paddingTop: 2 }}>{time}</span>
          <span style={{ fontSize: 14, lineHeight: 1.4 }}>{text}</span>
        </div>
      ))}
      {all ? null : (
        <button type="button" onClick={onAll} style={{ width: "100%", height: 44, marginTop: 6, border: "1px solid #E4E4E2", borderRadius: 12, background: "#FFFFFF", fontSize: 14, fontWeight: 600, color: "#18181B" }}>Show all activity</button>
      )}
    </section>
  );
}

function TasksCard({ answered, onAnswer }: { answered: boolean; onAnswer: (text: string) => void }) {
  const tasks = [
    ["Test with 50 real tenant emails", "Lena · no agent", "Up next"],
    ["Sort incoming tenant emails", "Tom · Claude Code", "In progress"],
    ["Reply drafts from the knowledge base", "Sara · OpenCode", answered ? "In progress" : "Needs input"],
    ["Connect the shared inbox", "Lena · Grok Build", "Done"],
  ];
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Lindenhof tasks</h2>
      {!answered ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <p style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>Repair requests: write a reply draft or just forward them to the caretaker?</p>
          <button type="button" onClick={() => onAnswer("Write a reply draft")} style={{ height: 48, border: 0, borderRadius: 14, background: "#18181B", color: "#fff", fontSize: 15, fontWeight: 600 }}>Write a reply draft</button>
          <button type="button" onClick={() => onAnswer("Just forward to the caretaker")} style={{ height: 48, border: 0, borderRadius: 14, background: "#EDEDEC", color: "#18181B", fontSize: 15, fontWeight: 600 }}>Just forward to the caretaker</button>
        </div>
      ) : null}
      {tasks.map(([title, who, status]) => (
        <div key={title} style={{ padding: "10px 0", borderTop: "1px solid #EDEDEC" }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{title}</div>
          <div style={{ fontSize: 13, color: "#5F6168", marginTop: 2 }}>{who} · {status}</div>
        </div>
      ))}
    </section>
  );
}

function MobileProject({ slug, answered }: { slug: string; answered: boolean }) {
  const project = projectBySlug(slug);
  if (!project) return <p>Coming soon</p>;
  const tasks = PROJECT_TASKS[slug] || [];
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <p style={{ margin: 0, fontSize: 13, color: "#5F6168" }}>{project.client}</p>
      <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.2 }}>{project.title}</h1>
      <p style={{ margin: 0, color: "#5F6168" }}>{project.phase} · {project.pct}%</p>
      {tasks.map((task) => (
        <div key={task.title} style={{ padding: "10px 0", borderTop: "1px solid #EDEDEC" }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{task.title}</div>
          <div style={{ fontSize: 13, color: "#5F6168", marginTop: 2 }}>{task.person} · {task.agent} · {slug === "lindenhof" && task.person === "Sara" && answered ? "In progress" : task.status}</div>
        </div>
      ))}
    </section>
  );
}

function MobilePerson({ slug, answered }: { slug: string; answered: boolean }) {
  const person = personBySlug(slug);
  if (!person) return <p>Coming soon</p>;
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16 }}>
      <p style={{ margin: 0, color: "#5F6168" }}>{person.agent}</p>
      <h1 style={{ margin: "6px 0", fontSize: 24 }}>{person.name}</h1>
      <p style={{ margin: 0 }}>{person.slug === "sara" && answered ? "Continuing with your answer" : person.doing}</p>
    </section>
  );
}

function MobileReports() {
  return (
    <section style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <h1 style={{ margin: 0, fontSize: 24 }}>Reports</h1>
      <p style={{ margin: 0 }}>Hours saved this week: 312.4 h</p>
      <p style={{ margin: 0 }}>Emails sorted: 1,284</p>
      <p style={{ margin: 0 }}>Calls answered: 238</p>
    </section>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const dialog = document.getElementById("mobile-sheet");
    dialog?.focus();
  }, [title]);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 5, background: "rgba(24,24,27,.4)", display: "flex", alignItems: "flex-end" }}>
      <button type="button" aria-label="Close" onClick={onClose} style={{ position: "absolute", inset: 0, border: 0, background: "transparent" }} />
      <div id="mobile-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{ position: "relative", width: "100%", background: "#fff", borderRadius: "20px 20px 0 0", padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>{title}</h2>
          <button type="button" onClick={onClose} style={{ border: 0, background: "transparent", fontWeight: 600 }}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}
