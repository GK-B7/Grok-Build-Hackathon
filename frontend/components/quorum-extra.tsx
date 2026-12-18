"use client";

import Link from "next/link";
import { PROJECT_TASKS, PROJECTS, TEAM, personBySlug, projectBySlug } from "@/lib/quorum-routes";

const NAV = [
  ["/", "Overview"],
  ["/projects", "Projects"],
  ["/tasks", "Tasks"],
  ["/team", "Team"],
  ["/client-portal", "Client portal"],
  ["/access", "Who sees what"],
  ["/reports", "Reports"],
] as const;

export function QuorumExtra({ pathname, answered }: { pathname: string; answered: boolean }) {
  const slug = pathname.split("/")[2] || "";
  const project = pathname.startsWith("/projects/") ? projectBySlug(slug) : undefined;
  const person = pathname.startsWith("/team/") ? personBySlug(slug) : undefined;
  const missing = (pathname.startsWith("/projects/") && !project) || (pathname.startsWith("/team/") && pathname !== "/team" && !person);

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "#F4F4F5", color: "#1A1C21", fontFamily: "Instrument Sans, ui-sans-serif, system-ui, sans-serif" }}>
      <nav aria-label="Main navigation" style={{ width: 240, padding: "24px 14px", display: "flex", flexDirection: "column", gap: 4, background: "rgba(255,255,255,.7)", borderRight: "1px solid #EAEAEC" }}>
        <Link href="/" style={{ fontWeight: 700, fontSize: 22, letterSpacing: "-0.03em", color: "#1A1C21", textDecoration: "none", padding: "4px 12px 20px" }}>Quorum</Link>
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} style={{ padding: "10px 12px", borderRadius: 10, color: "#1A1C21", textDecoration: "none", background: pathname === href || pathname.startsWith(`${href}/`) ? "#EAEAEC" : "transparent" }}>{label}</Link>
        ))}
        <p style={{ margin: "16px 12px 4px", fontSize: 12, color: "#6A6F74" }}>Projects</p>
        {PROJECTS.map((item) => (
          <Link key={item.slug} href={`/projects/${item.slug}`} style={{ padding: "8px 12px", color: "#1A1C21", textDecoration: "none" }}>{item.name}</Link>
        ))}
        <p style={{ margin: "16px 12px 4px", fontSize: 12, color: "#6A6F74" }}>Team</p>
        {TEAM.map((item) => (
          <Link key={item.slug} href={`/team/${item.slug}`} style={{ padding: "8px 12px", color: "#1A1C21", textDecoration: "none" }}>{item.name} · {item.agent}</Link>
        ))}
      </nav>
      <main style={{ flex: 1, padding: "40px clamp(16px, 4vw, 48px)", maxWidth: 880 }}>
        {missing ? (
          <>
            <h1 style={{ margin: 0, fontSize: 36 }}>Coming soon</h1>
            <p style={{ color: "#6A6F74" }}>This page is not ready yet.</p>
            <Link href="/">Back to overview</Link>
          </>
        ) : null}
        {pathname === "/reports" ? <Reports /> : null}
        {pathname === "/team" ? <TeamList answered={answered} /> : null}
        {person ? <Person slug={person.slug} answered={answered} /> : null}
        {project && project.slug !== "lindenhof" ? <Project slug={project.slug} answered={answered} /> : null}
      </main>
    </div>
  );
}

function Reports() {
  const stats = [
    ["Hours saved this week", "312.4 h"],
    ["Emails sorted", "1,284"],
    ["Calls answered", "238"],
    ["Orders posted", "312"],
    ["Tasks done", "9"],
  ];
  return (
    <>
      <p style={{ margin: 0, color: "#6A6F74" }}>This week</p>
      <h1 style={{ margin: "8px 0 24px", fontSize: 40, letterSpacing: "-0.03em" }}>Reports</h1>
      <div style={{ display: "grid", gap: 12 }}>
        {stats.map(([label, value]) => (
          <div key={label} style={{ background: "#fff", border: "1px solid #EAEAEC", borderRadius: 16, padding: 18, display: "flex", justifyContent: "space-between" }}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
    </>
  );
}

function TeamList({ answered }: { answered: boolean }) {
  return (
    <>
      <h1 style={{ margin: "0 0 24px", fontSize: 40, letterSpacing: "-0.03em" }}>Team and agents</h1>
      <div style={{ display: "grid", gap: 12 }}>
        {TEAM.map((person) => (
          <Link key={person.slug} href={`/team/${person.slug}`} style={{ background: "#fff", border: "1px solid #EAEAEC", borderRadius: 16, padding: 18, color: "#1A1C21", textDecoration: "none" }}>
            <strong>{person.name}</strong> · {person.agent}
            <div style={{ color: "#6A6F74", marginTop: 4 }}>{person.slug === "sara" && answered ? "Continuing with your answer" : person.doing}</div>
          </Link>
        ))}
      </div>
    </>
  );
}

function Person({ slug, answered }: { slug: string; answered: boolean }) {
  const person = personBySlug(slug);
  if (!person) return null;
  const doing = person.slug === "sara" && answered ? "Continuing with your answer" : person.doing;
  const status = person.slug === "sara" ? (answered ? "In progress" : "Needs input") : person.status;
  return (
    <>
      <p style={{ margin: 0, color: "#6A6F74" }}>{person.agent}</p>
      <h1 style={{ margin: "8px 0 8px", fontSize: 40, letterSpacing: "-0.03em" }}>{person.name}</h1>
      <p style={{ margin: 0, fontSize: 18 }}>{doing}</p>
      <p style={{ color: "#6A6F74" }}>{status} · {person.task}</p>
      <Link href="/projects/lindenhof">Open Lindenhof board</Link>
    </>
  );
}

function Project({ slug, answered }: { slug: string; answered: boolean }) {
  const project = projectBySlug(slug);
  const tasks = PROJECT_TASKS[slug] || [];
  if (!project) return null;
  return (
    <>
      <p style={{ margin: 0, color: "#6A6F74" }}>{project.client}</p>
      <h1 style={{ margin: "8px 0 8px", fontSize: 40, letterSpacing: "-0.03em" }}>{project.title}</h1>
      <p style={{ color: "#6A6F74" }}>{project.phase} · {project.phaseNote} · {project.pct}%</p>
      <div style={{ display: "grid", gap: 10, marginTop: 24 }}>
        {tasks.map((task) => {
          const status = slug === "lindenhof" && task.person === "Sara" && answered ? "In progress" : task.status;
          return (
            <div key={task.title} style={{ background: "#fff", border: "1px solid #EAEAEC", borderRadius: 16, padding: 16 }}>
              <strong>{task.title}</strong>
              <div style={{ color: "#6A6F74", marginTop: 4 }}>{task.person} · {task.agent} · {status}{task.note ? ` · ${task.note}` : ""}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}
