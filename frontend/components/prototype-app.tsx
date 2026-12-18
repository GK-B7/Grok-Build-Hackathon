"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { QR } from "./qr-path";
import type { ProjectView } from "@/lib/api";
import { boardFrom, type Board, type BoardTask } from "@/lib/board";

type View = "uebersicht" | "projekt" | "aufgabe" | "rechte" | "kunde" | "handy";
type Overlay = "" | "manager" | "ping" | "qr";
type Mgr = "who" | "stuck" | "agents" | "status";
type QrRole = "team" | "kunde" | "view";
type Mobile = "who" | "q" | "done";
type Person = "Lena" | "Tom" | "Sara";
type Status = "up_next" | "in_progress" | "needs_input" | "done";

const P: Record<Person, { c: string; agent: string }> = {
  Lena: { c: "#1E4954", agent: "Grok Build" },
  Tom: { c: "#5B6B82", agent: "Claude Code" },
  Sara: { c: "#8A6A4F", agent: "OpenCode" },
};

const ST: Record<Status, { label: string; dot: string; bg: string; fg: string }> = {
  up_next: { label: "Up next", dot: "#8A8F94", bg: "#EEEEF0", fg: "#48484A" },
  in_progress: { label: "In progress", dot: "#1E4954", bg: "#DEE3E2", fg: "#1E4954" },
  needs_input: { label: "Needs input", dot: "#C98A2B", bg: "#F3E9D6", fg: "#7A4E12" },
  done: { label: "Done", dot: "#5E8A6B", bg: "#C3CDC6", fg: "#2F5A3D" },
};

const CARDS = [
  { name: "Sara" as Person, role: "Reply drafts", agent: "with OpenCode", bg: "#FBFBF8", mut: "#565B60", line: "#C98A2B", st: "waiting on you" },
  { name: "Tom" as Person, role: "Sorting emails", agent: "with Claude Code", bg: "#BCCBDB", mut: "#3E4A57", line: "#1E4954", st: "working" },
  { name: "Lena" as Person, role: "Mailbox and tests", agent: "with Grok Build", bg: "#C3CDC6", mut: "#3F4A44", line: "#2F5A3D", st: "ready" },
];

const SLOTS: [string, number, number][] = [
  ["translateZ(0)", 1, 3],
  ["translate3d(42px,-20px,-45px) rotateZ(6deg)", 0.97, 2],
  ["translate3d(-48px,-36px,-90px) rotateZ(-9deg)", 0.95, 1],
];

type Props = {
  view: ProjectView;
  onAnswer: (text: string) => void;
};

export function PrototypeApp({ view: project, onAnswer }: Props) {
  const board = boardFrom(project);
  const [view, setView] = useState<View>("uebersicht");
  const [ov, setOv] = useState<Overlay>("");
  const [ci, setCi] = useState(0);
  const [mgr, setMgr] = useState<Mgr>("who");
  const [qrRole, setQrRole] = useState<QrRole>("team");
  const [pingSent, setPingSent] = useState(false);
  const [mobileStep, setMobileStep] = useState<Mobile>("who");
  const [mobileName, setMobileName] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [urg, setUrg] = useState(1);
  const [copied, setCopied] = useState(false);
  const [own, setOwn] = useState("");
  const [ask, setAsk] = useState("");
  const [mgrText, setMgrText] = useState("");
  const [pingNote, setPingNote] = useState("");

  const question = board.question;
  const focusTask =
    board.tasks.find((task) => task.id === taskId) ??
    board.tasks.find((task) => task.id === question?.taskId) ??
    board.tasks.find((task) => task.st === "in_progress") ??
    board.tasks[0] ??
    null;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOv("");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(next: View) {
    setView(next);
    setOv("");
    window.scrollTo(0, 0);
  }

  function answerWith(text: string) {
    const value = text.trim();
    if (!value || !question) return;
    onAnswer(value);
    if (view === "handy") setMobileStep("done");
  }

  const tasks = board.tasks;
  const full = view === "kunde" || view === "handy";
  const screen =
    view === "uebersicht" ? (
      <Overview board={board} ci={ci} tasks={tasks} onAnswer={answerWith} onGo={go} onCard={() => setCi((value) => (value + 1) % CARDS.length)} onManager={(topic) => { setMgr(topic); setOv("manager"); }} onAsk={() => { setMgr("who"); setOv("manager"); }} ask={ask} setAsk={setAsk} onPing={() => { setPingSent(false); setOv("ping"); }} onQr={() => { setCopied(false); setOv("qr"); }} />
    ) : view === "projekt" ? (
      <Project board={board} tasks={tasks} onAnswer={answerWith} onGo={go} onTask={(id) => { setTaskId(id); go("aufgabe"); }} onManager={() => { setMgr("who"); setOv("manager"); }} onPing={() => { setPingSent(false); setOv("ping"); }} onQr={() => { setCopied(false); setOv("qr"); }} />
    ) : view === "aufgabe" ? (
      <TaskView board={board} task={focusTask} own={own} setOwn={setOwn} onAnswer={answerWith} onGo={go} onPing={() => { setPingSent(false); setOv("ping"); }} onManager={() => { setMgr("stuck"); setOv("manager"); }} />
    ) : view === "rechte" ? (
      <Rights />
    ) : view === "kunde" ? (
      <Customer board={board} onAnswer={answerWith} onBack={() => go("uebersicht")} />
    ) : (
      <Phone board={board} step={mobileStep} name={mobileName} onPick={(person) => { setMobileName(person); setMobileStep("q"); }} onAnswer={answerWith} onReset={() => setMobileStep("who")} onBack={() => go("uebersicht")} />
    );

  return (
    <div className="proto" lang="en">
      {full ? screen : <div className="app">{sidebar(view, go, () => { setCopied(false); setOv("qr"); }, () => { setMgr("who"); setOv("manager"); })}{screen}</div>}
      {ov ? (
        <>
          <button type="button" className="backdrop" aria-label="Close window" onClick={() => setOv("")} />
          {ov === "manager" ? <Manager topic={mgr} board={board} onTopic={(topic) => setMgr(topic)} onClose={() => setOv("")} onGo={go} onTask={(id) => { setTaskId(id); go("aufgabe"); }} onPing={() => { setPingSent(false); setOv("ping"); }} text={mgrText} setText={setMgrText} onAsk={() => { setMgr("who"); setMgrText(""); }} /> : null}
          {ov === "ping" ? <Ping sent={pingSent} urg={urg} note={pingNote} onUrg={setUrg} onNote={setPingNote} onSend={() => setPingSent(true)} onClose={() => setOv("")} /> : null}
          {ov === "qr" ? <QrPanel role={qrRole} copied={copied} onRole={setQrRole} onCopy={() => { void navigator.clipboard?.writeText("https://beyond-the-terminal.app/p/lindenhof").catch(() => undefined); setCopied(true); }} onClose={() => setOv("")} onPhone={() => go("handy")} /> : null}
        </>
      ) : null}
    </div>
  );
}

function sidebar(view: View, go: (view: View) => void, onQr: () => void, onManager: () => void) {
  const item = (id: View, label: string) => (
    <button type="button" className={`nav ${view === id ? "on" : ""}`} onClick={() => go(id)}>
      {label}
    </button>
  );
  return (
    <nav className="side" aria-label="Main navigation">
      <div className="brand">
        <div className="logo"><Logo /></div>
        Beyond the Terminal
      </div>
      {item("uebersicht", "Overview")}
      {item("projekt", "Lindenhof project")}
      {item("aufgabe", "Tasks")}
      <button type="button" className="nav" onClick={onQr}>QR shortcut</button>
      {item("rechte", "Who can see what")}
      <div style={{ height: 12 }} />
      <p className="label" style={{ padding: "0 12px 6px", fontSize: 11 }}>Other views</p>
      {item("kunde", "Customer portal (external)")}
      {item("handy", "Phone after the scan")}
      <div style={{ flexGrow: 1, minHeight: 24 }} />
      <button type="button" className="nav dark" onClick={onManager}>Ask the manager</button>
    </nav>
  );
}

function QuestionButtons({ options, onAnswer, extra }: { options: string[]; onAnswer: (text: string) => void; extra?: ReactNode }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
      {options.map((option, index) => (
        <button type="button" key={option} className={index === 0 ? "btn dark" : "btn"} onClick={() => onAnswer(option)}>{option}</button>
      ))}
      {extra}
    </div>
  );
}

function Overview(props: {
  board: Board;
  ci: number;
  tasks: Board["tasks"];
  ask: string;
  setAsk: (value: string) => void;
  onAnswer: (text: string) => void;
  onGo: (view: View) => void;
  onCard: () => void;
  onManager: (topic: Mgr) => void;
  onAsk: () => void;
  onPing: () => void;
  onQr: () => void;
}) {
  const question = props.board.question;
  const online = props.board.agents.filter((agent) => agent.online).length;
  const front = CARDS[props.ci];
  return (
    <main className="main" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section style={{ position: "relative", padding: "40px 0 8px", backgroundImage: "radial-gradient(#D6D8DB 1px, transparent 1px)", backgroundSize: "22px 22px" }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 30% 40%, rgba(244,244,245,0) 0%, var(--bg) 70%)" }} />
        <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ flex: "1 1 420px", minWidth: 0 }}>
            <span className="chip" style={{ background: "#fff", border: "1px solid var(--line)", fontWeight: 500, padding: "6px 14px", fontSize: 13 }}>{props.board.client} · {online} online</span>
            <h1 style={{ marginTop: 16, fontSize: "clamp(36px, 4.4vw, 56px)", lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.035em" }}>
              {props.board.projectName}
              <br />
              <span className="mut">{question ? "A question is waiting for you." : "Everything on the board is moving."}</span>
            </h1>
          </div>
          <div style={{ flex: "0 1 400px", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <button type="button" className="stage" onClick={props.onCard} aria-label={`Show the next card, front: ${front.name}`}>
              <span aria-hidden="true" style={{ position: "absolute", left: "50%", top: "60%", width: 320, height: 110, marginLeft: -160, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(26,28,33,.18), transparent)", filter: "blur(6px)", animation: "shadowpulse 7s ease-in-out infinite" }} />
              <span className="spin">
                {CARDS.map((card, index) => {
                  const slot = SLOTS[(index - props.ci + 3) % 3];
                  return (
                    <span key={card.name} className="bc" style={{ transform: slot[0], opacity: slot[1], zIndex: slot[2] }}>
                      <span className="bc-in" style={{ background: card.bg }}>
                        <span style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 11, fontWeight: 600, color: card.mut }}>
                            <span className="logo" style={{ width: 18, height: 18, borderRadius: 5 }}><Logo size={11} /></span>
                            Beyond the Terminal
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: card.mut }}>
                            <span style={{ width: 7, height: 7, borderRadius: "50%", background: card.line }} />
                            {card.st}
                          </span>
                        </span>
                        <span style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                          <span style={{ display: "block" }}>
                            <span style={{ display: "block", fontSize: 24, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1 }}>{card.name}</span>
                            <span style={{ display: "block", marginTop: 4, fontSize: 12, color: card.mut }}>{card.role}</span>
                            <span style={{ display: "block", marginTop: 10, width: 28, height: 2, background: card.line }} />
                            <span style={{ display: "block", marginTop: 8, fontSize: 12, fontWeight: 600 }}>{card.agent}</span>
                            <span style={{ display: "block", marginTop: 2, fontSize: 11, color: card.mut }}>Lindenhof project</span>
                          </span>
                          <span className="qrmini"><QrCode size={44} /></span>
                        </span>
                      </span>
                    </span>
                  );
                })}
              </span>
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12, color: "var(--mut)" }}>
              {CARDS.map((card, index) => (
                <span key={card.name} style={{ width: index === props.ci ? 18 : 6, height: 6, borderRadius: 3, background: index === props.ci ? "#1A1C21" : "#C9CCCF", transition: "all .4s" }} />
              ))}
              <span style={{ marginLeft: 4 }}>Tap a card for the next one</span>
            </div>
          </div>
        </div>
        <form
          onSubmit={(event) => { event.preventDefault(); props.onAsk(); }}
          style={{ position: "relative", marginTop: 24, display: "flex", alignItems: "center", gap: 12, background: "#fff", borderRadius: 999, padding: "6px 6px 6px 22px", border: "1px solid var(--line)", boxShadow: "0 0 0 6px rgba(188,203,219,.35), 0 10px 30px rgba(26,28,33,.06)" }}
        >
          <Spark />
          <label htmlFor="ask" className="sr">Ask the manager</label>
          <input id="ask" value={props.ask} onChange={(event) => props.setAsk(event.target.value)} placeholder="Ask the project manager: who is working on what?" style={{ flex: 1, minWidth: 0, border: 0, outline: 0, font: "inherit", fontSize: 16, height: 48, background: "transparent" }} />
          <button className="btn dark" type="submit">Ask</button>
        </form>
        <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          <button type="button" className="pill" onClick={() => props.onManager("who")}>Who is working on what?</button>
          <button type="button" className="pill" onClick={() => props.onManager("stuck")}>Where is it stuck?</button>
          <button type="button" className="pill" onClick={() => props.onManager("agents")}>Which agents are running?</button>
          <button type="button" className="pill" onClick={() => props.onManager("status")}>{props.board.client} status in 3 sentences</button>
        </div>
      </section>
      <div className="bento">
        <section className={`tile s4 ${question ? "q-card" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="hl" style={{ alignSelf: "flex-start" }}><i />{question ? "Needs you now" : "No open question"}</h2>
          {question ? (
            <>
              <p className="small mut">{question.asker} · {question.taskTitle} · asks {question.askedOf}</p>
              <p style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.02em" }}>{question.text}</p>
              <QuestionButtons options={question.options} onAnswer={props.onAnswer} extra={<button type="button" className="btn ghost" onClick={() => props.onGo("aufgabe")}>Your own answer …</button>} />
            </>
          ) : (
            <p style={{ fontSize: 18, lineHeight: 1.4 }}>The latest answers are already stored. New questions from the agents will show up here.</p>
          )}
          <button type="button" className="btn ghost" style={{ alignSelf: "flex-start", padding: 0 }} onClick={props.onPing}><Bell />Ping the team</button>
        </section>
        <button type="button" className="tile s2" onClick={props.onQr} style={{ background: "var(--ink)", borderColor: "var(--ink)", color: "#fff", display: "flex", flexDirection: "column", gap: 14, textAlign: "left" }}>
          <span aria-hidden="true" style={{ position: "absolute", width: 260, height: 260, right: -90, top: -90, borderRadius: "50%", background: "radial-gradient(circle, rgba(188,203,219,.45), transparent 65%)", animation: "glow 4s infinite" }} />
          <span className="label" style={{ color: "var(--blue)", position: "relative" }}>Shortcut</span>
          <span style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.2, position: "relative" }}>Open the project on a phone</span>
          <span style={{ position: "relative", alignSelf: "center", width: 132, height: 132, background: "#fff", borderRadius: 16, padding: 12, display: "block" }}>
            <QrCode size={108} label="QR code for the project" />
            <span aria-hidden="true" style={{ position: "absolute", left: 6, right: 6, height: 2, background: "var(--green)", boxShadow: "0 0 12px 2px rgba(94,138,107,.7)", animation: "scan 2.6s ease-in-out infinite" }} />
          </span>
          <span style={{ fontSize: 13, color: "#C9CCCF", position: "relative", textAlign: "center" }}>Scan, pick a role, start. For the team and the client.</span>
        </button>
        <button type="button" className="tile s3" onClick={() => props.onGo("projekt")} style={{ color: "var(--ink)", display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
          <span style={{ display: "flex", justifyContent: "space-between", gap: 8, width: "100%" }}>
            <span>
              <span className="small mut" style={{ display: "block" }}>{props.board.client}</span>
              <span style={{ display: "block", marginTop: 2, fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>{props.board.projectName}</span>
            </span>
            <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: "-0.04em" }}>{props.board.progress}<span className="mut" style={{ fontSize: 20 }}>%</span></span>
          </span>
          <span style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", gap: 3, width: "100%" }}>
            {(["done", "in_progress", "needs_input", "up_next"] as Status[]).flatMap((key) => props.tasks.filter((task) => task.st === key)).map((task) => (
              <span key={task.id} style={{ flex: 1, background: ST[task.st].dot, transformOrigin: "left", animation: "fill .9s both" }} />
            ))}
          </span>
          <span className="small mut" style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            <span>{props.tasks.filter((task) => task.st === "done").length} done</span>
            <span>{props.tasks.filter((task) => task.st === "in_progress").length} in progress</span>
            <span>{props.tasks.filter((task) => task.st === "needs_input").length} needs input</span>
            <span>{props.tasks.filter((task) => task.st === "up_next").length} up next</span>
          </span>
          <span style={{ fontSize: 14, fontWeight: 600, color: "var(--teal)" }}>Open project →</span>
        </button>
        <section className="tile s3" style={{ display: "flex", flexDirection: "column" }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>The team and their agents</h2>
          {props.board.agents.map((agent) => (
            <div className="row" key={agent.id}>
              <Av name={agent.owner} online={agent.online} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 15, fontWeight: 600 }}>{agent.owner} <span className="mut" style={{ fontWeight: 500 }}>· {agent.kind}</span></p>
                <p className="small mut" style={{ marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{agent.now}<span style={{ animation: "blink 1s infinite" }}>▍</span></p>
              </div>
              <Chip k={agent.status} />
              <button type="button" className="iconbtn" aria-label={`Ping ${agent.owner}`} onClick={props.onPing}><Bell /></button>
            </div>
          ))}
        </section>
        <section className="tile s6">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green)", animation: "blink 1.6s infinite" }} />
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>Live activity</h2>
          </div>
          {props.board.events.map((event) => (
            <div className="row" key={event.id} style={{ alignItems: "flex-start", fontSize: 14 }}>
              <span className="mut" style={{ width: 54, flex: "none" }}>{event.time}</span>
              <span style={{ width: 8, height: 8, borderRadius: "50%", marginTop: 6, flex: "none", background: event.color }} />
              <span>{event.text}</span>
            </div>
          ))}
        </section>
      </div>
      <div className="outline" aria-hidden="true">Beyond the Terminal</div>
    </main>
  );
}

function Project(props: {
  board: Board;
  tasks: Board["tasks"];
  onAnswer: (text: string) => void;
  onGo: (view: View) => void;
  onTask: (id: string) => void;
  onManager: () => void;
  onPing: () => void;
  onQr: () => void;
}) {
  const question = props.board.question;
  const online = props.board.agents.filter((agent) => agent.online);
  return (
    <main className="main" style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 24 }}>
      <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 20px" }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <p className="small mut">{props.board.client}</p>
          <h1 style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.03em" }}>{props.board.projectName}</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {online.map((agent) => <Av key={agent.id} name={agent.owner} small online={agent.online} />)}
          <span className="small mut" style={{ marginLeft: 4 }}>{online.length} online</span>
        </div>
        <button type="button" className="btn" onClick={props.onQr}><QrIcon />Share QR</button>
        <button type="button" className="btn" onClick={() => props.onGo("kunde")}>Customer portal</button>
        <button type="button" className="btn dark" onClick={props.onManager}>Ask the manager</button>
      </header>
      <section className="card" style={{ display: "flex", flexWrap: "wrap", gap: "16px 32px" }}>
        <div style={{ flex: "1 1 420px", minWidth: 0 }}>
          <p className="label">Client request</p>
          <p style={{ marginTop: 8, fontSize: 17, lineHeight: 1.5 }}>{props.board.clientRequest}</p>
        </div>
        <div style={{ display: "flex", gap: 24, alignItems: "flex-end" }} className="small mut">
          <div>Progress<p style={{ fontSize: 22, fontWeight: 700, color: "var(--ink)" }}>{props.board.done} / {props.board.total}</p></div>
          <div>Open questions<p style={{ fontSize: 22, fontWeight: 700, color: question ? "var(--amberInk)" : "var(--ink)" }}>{question ? 1 : 0}</p></div>
        </div>
      </section>
      {question ? (
        <section className="card q-card" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
          <div style={{ flex: "1 1 420px", minWidth: 0 }}>
            <p className="small" style={{ color: "var(--amberInk)", fontWeight: 600 }}>{question.asker} asks {question.askedOf} · {question.taskTitle}</p>
            <p style={{ marginTop: 6, fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>{question.text}</p>
          </div>
          <QuestionButtons options={question.options} onAnswer={props.onAnswer} extra={<button type="button" className="btn ghost" onClick={props.onPing}><Bell />Ping {question.askedOf}</button>} />
        </section>
      ) : null}
      <section style={{ position: "relative", display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="cursor" style={{ left: "30%", top: 110, animation: "drift1 9s ease-in-out infinite" }}><Cursor color="#5B6B82" /><span style={{ background: "#5B6B82" }}>Tom</span></div>
        <div className="cursor" style={{ left: "72%", top: 160, animation: "drift2 11s ease-in-out infinite" }}><Cursor color="#1E4954" /><span style={{ background: "#1E4954" }}>Lena</span></div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>Tasks</h2>
          <button type="button" className="btn dark">+ New task</button>
        </div>
        <div className="cols">
          {(["up_next", "in_progress", "needs_input", "done"] as Status[]).map((key) => {
            const list = props.tasks.filter((task) => task.st === key);
            return (
              <div className="col" key={key}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "2px 6px" }}>
                  <span style={{ width: 10, height: 10, borderRadius: "50%", background: ST[key].dot, animation: "blink 2s infinite" }} />
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{ST[key].label}</span>
                  <span className="small mut">{list.length}</span>
                </div>
                {list.map((task) => (
                  <button type="button" key={task.id} className={`task ${task.st === "needs_input" ? "need" : ""}`} onClick={() => props.onTask(task.id)}>
                    <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>{task.title}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--mut2)" }}>
                      <Av name={task.person} small online={false} />
                      {task.person} · {task.agent}
                    </span>
                    {task.note ? <Chip k={task.st === "needs_input" ? "needs_input" : task.st === "in_progress" ? "up_next" : task.st} text={task.note} /> : null}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      <section id="agents" className="card">
        <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 10 }}>Agents on this project</h2>
        {props.board.agents.length === 0 ? <p className="small mut">No agents have joined this project yet.</p> : null}
        {props.board.agents.map((agent) => (
          <div className="row" key={agent.id} style={{ flexWrap: "wrap", gap: "8px 16px", padding: "12px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, width: 200 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: agent.online ? ST[agent.status].dot : "#C9CCCF" }} />
              <div>
                <p style={{ fontSize: 15, fontWeight: 600 }}>{agent.kind}</p>
                <p className="mut" style={{ fontSize: 12 }}>of {agent.owner}</p>
              </div>
            </div>
            <p style={{ flex: "1 1 200px", fontSize: 14, color: "var(--mut2)" }}>{agent.task}</p>
            <p style={{ flex: "1 1 260px", fontSize: 14, fontStyle: "italic" }}>„{agent.now}“</p>
            <span className="mut" style={{ fontSize: 12, width: 90, textAlign: "right" }}>{agent.seen}</span>
          </div>
        ))}
      </section>
    </main>
  );
}

function TaskView(props: {
  board: Board;
  task: BoardTask | null;
  own: string;
  setOwn: (value: string) => void;
  onAnswer: (text: string) => void;
  onGo: (view: View) => void;
  onPing: () => void;
  onManager: () => void;
}) {
  const task = props.task;
  if (!task) {
    return (
      <main className="main" style={{ paddingTop: 40 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>No tasks yet</h1>
        <p className="mut" style={{ marginTop: 8 }}>Create a task on the project board first.</p>
      </main>
    );
  }
  const question = props.board.question?.taskId === task.id ? props.board.question : null;
  const agent = props.board.agents.find((item) => item.taskId === task.id);
  const agentName = task.agent === "no agent" ? "No agent" : task.agent;
  const agentOptions = props.board.agents.map((item) => `${item.kind} (${item.owner})`);
  const currentAgent = agent ? `${agent.kind} (${agent.owner})` : "No agent";
  const now = question
    ? `${question.asker} is waiting for an answer from ${question.askedOf}.`
    : agent
      ? `${agent.kind}: “${agent.now}”`
      : task.note || ST[task.st].label;
  return (
    <main className="main" style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 24 }}>
      <nav aria-label="Path" className="small mut" style={{ display: "flex", gap: 8 }}>
        <a href="#uebersicht" onClick={(event) => { event.preventDefault(); props.onGo("uebersicht"); }}>Overview</a>
        ›
        <a href="#projekt" onClick={(event) => { event.preventDefault(); props.onGo("projekt"); }}>{props.board.client} · {props.board.projectName}</a>
        ›<span>Task</span>
      </nav>
      <header style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div>
          <Chip k={task.st} />
          <h1 style={{ marginTop: 10, fontSize: 32, fontWeight: 700, letterSpacing: "-0.03em" }}>{task.title}</h1>
          <p className="mut" style={{ marginTop: 6 }}>{task.person} with {agentName}</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn" onClick={props.onPing}><Bell />Ping {task.person}</button>
          <button type="button" className="btn dark" onClick={props.onManager}>Summarise</button>
        </div>
      </header>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 520px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          {question ? (
            <section className="card q-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <p className="small" style={{ fontWeight: 600, color: "var(--amberInk)" }}>Question from {question.asker} · asks {question.askedOf}</p>
              <p style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.3 }}>{question.text}</p>
              <QuestionButtons options={question.options} onAnswer={props.onAnswer} />
              <form
                style={{ display: "flex", gap: 10 }}
                onSubmit={(event: FormEvent) => { event.preventDefault(); props.onAnswer(props.own); props.setOwn(""); }}
              >
                <label htmlFor="own" className="sr">Your own answer</label>
                <input id="own" className="input" value={props.own} onChange={(event) => props.setOwn(event.target.value)} placeholder="Or write your own answer …" />
                <button className="btn dark" type="submit">Send</button>
              </form>
              <p className="small mut">Anyone on the team can answer. The answer goes straight to the agent, and it continues immediately.</p>
            </section>
          ) : null}
          <section className="card">
            <p className="label">Right now</p>
            <p style={{ marginTop: 8, fontSize: 18, fontWeight: 500 }}>{now}</p>
          </section>
          <section className="card">
            <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>Project activity</h2>
            {props.board.events.length === 0 ? <p className="small mut">Nothing has happened yet.</p> : null}
            {props.board.events.map((event) => (
              <div className="row" key={event.id} style={{ alignItems: "flex-start" }}>
                <span className="small mut" style={{ width: 48, flex: "none" }}>{event.time}</span>
                <span style={{ width: 10, height: 10, marginTop: 5, borderRadius: "50%", flex: "none", background: event.color }} />
                <p style={{ fontSize: 14, color: "var(--mut2)" }}>{event.text}</p>
              </div>
            ))}
          </section>
        </div>
        <aside className="card" key={task.id} style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <label className="small mut" htmlFor="s1">Status</label>
            <select id="s1" className="sel" style={{ marginTop: 6 }} defaultValue={ST[task.st].label} key={task.st}>
              {(Object.keys(ST) as Status[]).map((key) => <option key={key}>{ST[key].label}</option>)}
            </select>
          </div>
          <div>
            <label className="small mut" htmlFor="s2">Person</label>
            <select id="s2" className="sel" style={{ marginTop: 6 }} defaultValue={task.person}>
              {props.board.people.map((person) => <option key={person.name}>{person.name}</option>)}
              {props.board.people.some((person) => person.name === task.person) ? null : <option>{task.person}</option>}
            </select>
          </div>
          <div>
            <label className="small mut" htmlFor="s3">Agent</label>
            <select id="s3" className="sel" style={{ marginTop: 6 }} defaultValue={currentAgent}>
              {agentOptions.map((option) => <option key={option}>{option}</option>)}
              <option>No agent</option>
            </select>
          </div>
          <div style={{ borderTop: "1px solid var(--line2)", paddingTop: 16, display: "flex", justifyContent: "space-between", fontSize: 14 }}>
            <span className="mut">Agent online</span>
            {agent ? <span className={agent.online ? "yes" : "no"}>{agent.online ? "Yes" : "No"} · {agent.seen}</span> : <span className="mut">No agent on this task</span>}
          </div>
          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, borderTop: "1px solid var(--line2)", paddingTop: 16, fontSize: 14, cursor: "pointer" }}>
            <span><b style={{ display: "block" }}>Visible to the client</b><span className="small mut">Title and status in the customer portal</span></span>
            <input type="checkbox" defaultChecked style={{ width: 22, height: 22, accentColor: "var(--green)" }} />
          </label>
        </aside>
      </div>
    </main>
  );
}

function Rights() {
  const rows = [
    ["Overview of all projects", "Yes", "Only their own project", "Reads everything", "No"],
    ["Client request", "Read, edit", "Read, add", "Read", "Read via their own task"],
    ["Task board", "Everything", "Shared steps and status", "Everything", "Only their own task"],
    ["Create and assign a task", "Yes", "Request as a message", "Suggests", "No"],
    ["Change status", "Yes", "No", "No", "Own task"],
    ["Agent questions", "See, answer", "Only ones forwarded to them", "Summarises", "Asks questions"],
    ["Agent panel, “right now”", "Yes", "No", "Yes", "Reports its own status"],
    ["Who is online", "Names", "Count only", "Names", "No"],
    ["Ping, messages", "Yes", "Message to the team", "Drafts a ping with a tip", "No"],
    ["Activity", "Full", "Milestones only", "Full", "Writes entries"],
  ];
  return (
    <main className="main" style={{ paddingTop: 40, display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em" }}>Who can see and do what</h1>
        <p className="mut" style={{ marginTop: 6 }}>Four roles, one interface. The client sees a simpler view without agent internals.</p>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="t">
          <thead>
            <tr>
              <th scope="col" style={{ width: "22%" }}>Function</th>
              <th scope="col" style={{ width: "17%" }}>Team</th>
              <th scope="col" style={{ width: "21%" }}>Client (external)</th>
              <th scope="col" style={{ width: "19%" }}>Manager agent</th>
              <th scope="col" style={{ width: "21%" }}>Coding agent (MCP)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>
                <th scope="row">{row[0]}</th>
                <td className="yes">{row[1]}</td>
                <td className={row[2] === "No" ? "no" : undefined}>{row[2]}</td>
                <td className={row[3] === "No" ? "no" : undefined}>{row[3]}</td>
                <td className={row[4] === "No" ? "no" : undefined}>{row[4]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

const STEP: Record<Status, [string, string]> = {
  done: ["✓", "Done"],
  in_progress: ["•", "In progress"],
  needs_input: ["?", "Waiting for a decision"],
  up_next: ["", "Up next"],
};

function Customer(props: { board: Board; onAnswer: (text: string) => void; onBack: () => void }) {
  const { board } = props;
  const question = board.question;
  const online = board.agents.filter((agent) => agent.online).length;
  const names = board.people.map((person) => person.name);
  const team = names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return (
    <div style={{ minHeight: "100vh", background: "#FBFBFD" }}>
      <div className="demo-bar">View for the client (external) <button type="button" onClick={props.onBack}>Back to the team dashboard</button></div>
      <header style={{ borderBottom: "1px solid var(--line)", background: "#fff" }}>
        <div style={{ maxWidth: 960, margin: "0 auto", padding: "14px 24px", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <b>[Your team name]</b>
          <span className="small mut">Shared with {board.client} · no account needed</span>
        </div>
      </header>
      <main style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px 64px", display: "flex", flexDirection: "column", gap: 28 }}>
        <div>
          <p className="mut">{board.client}</p>
          <h1 style={{ marginTop: 6, fontSize: "clamp(32px, 5vw, 48px)", fontWeight: 700, letterSpacing: "-0.025em", lineHeight: 1.15, display: "flex", flexWrap: "wrap", alignItems: "center", gap: ".25em" }}>
            Your <span style={{ display: "inline-flex", alignItems: "center", gap: ".25em", background: "var(--blue)", borderRadius: 999, padding: "0 .4em .04em .3em", fontWeight: 500 }}><span style={{ width: ".28em", height: ".28em", borderRadius: "50%", background: "var(--teal)" }} />{board.projectName.toLowerCase()}</span>
          </h1>
          <p style={{ marginTop: 14, fontSize: 19, lineHeight: 1.5, color: "var(--mut2)", maxWidth: 640 }}>The team is working on it. You can see the current status here any time, without having to ask.</p>
        </div>
        <section className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <h2 style={{ fontSize: 20 }}>Progress</h2>
            <span className="mut">{board.done} of {board.total} steps done</span>
          </div>
          <div style={{ height: 10, borderRadius: 5, background: "var(--line)", overflow: "hidden" }}>
            <div style={{ width: `${board.progress}%`, height: "100%", background: "var(--green)", borderRadius: 5, transformOrigin: "left", animation: "fill 1s .3s both" }} />
          </div>
          {board.tasks.map((task) => (
            <div className="row" key={task.id} style={{ padding: "14px 0" }}>
              <span style={{ width: 26, height: 26, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", background: task.st === "up_next" ? "#C9CCCF" : ST[task.st].dot, color: "#fff", fontSize: 13, fontWeight: 700 }}>{STEP[task.st][0]}</span>
              <span style={{ flex: 1, fontSize: 16, fontWeight: 500 }}>{task.title}</span>
              <span style={{ fontSize: 14, fontWeight: 600, color: ST[task.st].fg }}>{STEP[task.st][1]}</span>
            </div>
          ))}
        </section>
        {question ? (
          <section className="card q-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <p className="small" style={{ fontWeight: 600, color: "var(--amberInk)" }}>A question for you · from {question.askedOf} on the team</p>
            <h2 style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.3 }}>{question.text}</h2>
            <QuestionButtons options={question.options} onAnswer={props.onAnswer} />
          </section>
        ) : <p style={{ color: "var(--greenInk)", fontWeight: 600 }}>No open questions. The team has everything it needs.</p>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
          <section className="card">
            <h2 style={{ fontSize: 17 }}>Your request</h2>
            <p style={{ marginTop: 10, lineHeight: 1.5, color: "var(--mut2)" }}>{board.clientRequest}</p>
          </section>
          <section className="card">
            <h2 style={{ fontSize: 17 }}>Your team</h2>
            <p style={{ marginTop: 10, lineHeight: 1.5, color: "var(--mut2)" }}>{team}, each with an AI coding agent. Agents online right now: {online}.</p>
          </section>
        </div>
        <form className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }} onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="n" style={{ fontSize: 17, fontWeight: 700 }}>Message to the team</label>
          <textarea id="n" rows={3} className="input" style={{ padding: 12, resize: "vertical" }} placeholder="Wishes, questions, new requirements …" />
          <button className="btn dark" style={{ alignSelf: "flex-start" }} type="submit">Send</button>
        </form>
      </main>
    </div>
  );
}

function Phone(props: { board: Board; step: Mobile; name: string; onPick: (name: string) => void; onAnswer: (text: string) => void; onReset: () => void; onBack: () => void }) {
  const question = props.board.question;
  let body: ReactNode;
  if (props.step === "who") {
    body = (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h1 style={{ margin: "12px 0 4px", fontSize: 34, fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1.05 }}>Who are you?<br /><span className="mut">One tap is enough.</span></h1>
        {props.board.people.map(({ name, agent }) => (
          <button type="button" key={name} onClick={() => props.onPick(name)} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 64, padding: "10px 14px", borderRadius: 18, border: "1px solid var(--line)", background: "#fff", fontSize: 17, fontWeight: 600, color: "var(--ink)", textAlign: "left" }}>
            <span className="av" style={{ width: 42, height: 42, background: personColor(name) }}>{name[0]}</span>
            <span style={{ flex: 1 }}>{name}<span className="mut" style={{ display: "block", fontSize: 13, fontWeight: 500 }}>with {agent}</span></span>
            <span className="mut">›</span>
          </button>
        ))}
        <p className="small mut" style={{ textAlign: "center" }}>No account, no password. Access through the QR code.</p>
      </div>
    );
  } else if (props.step === "q" && question) {
    body = (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h1 style={{ marginTop: 8, fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Hello {props.name}.<br /><span className="mut">{question.asker} is waiting for an answer.</span></h1>
        <section style={{ background: "#fff", border: "2px solid var(--amber)", borderRadius: 24, padding: 20, display: "flex", flexDirection: "column", gap: 14, animation: "pulse 2.2s infinite" }}>
          <span className="hl" style={{ alignSelf: "flex-start", fontSize: 13, padding: "5px 12px 5px 9px" }}><i style={{ width: 8, height: 8 }} />{question.taskTitle}</span>
          <p style={{ fontSize: 21, fontWeight: 600, lineHeight: 1.3 }}>{question.text}</p>
          {question.options.map((option, index) => (
            <button type="button" key={option} className={index === 0 ? "btn dark" : "btn"} style={{ width: "100%", minHeight: 52, fontSize: 16 }} onClick={() => props.onAnswer(option)}>{option}</button>
          ))}
        </section>
      </div>
    );
  } else if (props.step === "q") {
    body = (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center" }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em" }}>Hello {props.name}.</h1>
        <p style={{ fontSize: 16, color: "var(--mut2)", lineHeight: 1.45, maxWidth: 280 }}>Nothing is waiting for you right now. New questions from the agents show up here.</p>
        <button type="button" className="btn" onClick={props.onReset}>Start over</button>
      </div>
    );
  } else {
    body = (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center" }}>
        <div style={{ width: 96, height: 96, borderRadius: "50%", background: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center", animation: "popin .6s both" }}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em" }}>Done.</h1>
        <p style={{ fontSize: 16, color: "var(--mut2)", lineHeight: 1.45, maxWidth: 280 }}>Your answer is stored. The agent continues, and everyone on the team sees it immediately.</p>
        <button type="button" className="btn" onClick={props.onReset}>Start over</button>
      </div>
    );
  }
  return (
    <div style={{ minHeight: "100vh", background: "#E4E5E7" }}>
      <div className="demo-bar">Preview: this is how it looks on a phone after the QR scan <button type="button" onClick={props.onBack}>Back to the team dashboard</button></div>
      <div style={{ display: "flex", justifyContent: "center", padding: "32px 16px" }}>
        <div style={{ width: 390, maxWidth: "100%", minHeight: 780, background: "var(--bg)", borderRadius: 44, padding: "48px 20px 28px", display: "flex", flexDirection: "column", gap: 20, boxShadow: "0 0 0 10px #1A1C21, 0 40px 80px rgba(0,0,0,.25)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="logo" style={{ width: 30, height: 30 }}><Logo size={15} /></div>
            <div style={{ flex: 1 }}>
              <p className="mut" style={{ fontSize: 12 }}>{props.board.client}</p>
              <p style={{ fontSize: 15, fontWeight: 700 }}>{props.board.projectName}</p>
            </div>
            <span className="chip" style={{ background: "var(--sage)", color: "var(--greenInk)" }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--greenInk)" }} />Live</span>
          </div>
          {body}
        </div>
      </div>
    </div>
  );
}

function Manager(props: {
  topic: Mgr;
  board: Board;
  text: string;
  setText: (value: string) => void;
  onTopic: (topic: Mgr) => void;
  onClose: () => void;
  onGo: (view: View) => void;
  onTask: (id: string) => void;
  onPing: () => void;
  onAsk: () => void;
}) {
  const { board } = props;
  const question = board.question;
  const working = board.agents.filter((agent) => agent.online && agent.status === "in_progress");
  const online = board.agents.filter((agent) => agent.online);
  const stuck = board.tasks.filter((task) => task.st === "needs_input");
  const unstaffed = board.tasks.filter((task) => task.st === "up_next" && task.agent === "no agent");
  const topics: { id: Mgr; label: string }[] = [
    { id: "who", label: "Who is working on what?" },
    { id: "stuck", label: "Where is it stuck?" },
    { id: "agents", label: "Running agents" },
    { id: "status", label: `${board.client} status` },
  ];
  type Row = { title: string; detail: string; color: string; open: () => void };
  const agentRow = (agent: Board["agents"][number]): Row => ({
    title: `${agent.owner} · ${agent.kind}`,
    detail: `${agent.task} · “${agent.now}”`,
    color: agent.online ? ST[agent.status].dot : "#C9CCCF",
    open: () => (agent.taskId ? props.onTask(agent.taskId) : props.onGo("projekt")),
  });
  const taskRow = (task: Board["tasks"][number], detail: string): Row => ({
    title: task.title,
    detail,
    color: ST[task.st].dot,
    open: () => props.onTask(task.id),
  });
  const intro =
    props.topic === "who"
      ? `${board.people.length} people on the team, ${working.length} ${working.length === 1 ? "agent is" : "agents are"} working right now:`
      : props.topic === "stuck"
        ? stuck.length === 0
          ? unstaffed.length === 0 ? "Nothing is stuck right now." : "Nothing is stuck right now. One note:"
          : "These places need a person right now:"
        : props.topic === "agents"
          ? online.length === 0 ? "No agent is online right now." : `${online.length} ${online.length === 1 ? "agent is" : "agents are"} online:`
          : `${board.projectName} for ${board.client}: ${board.done} of ${board.total} tasks done. ${question ? `${question.asker} is waiting for an answer from ${question.askedOf}.` : "No question is open."}`;
  const rows: Row[] =
    props.topic === "who"
      ? board.agents.map(agentRow)
      : props.topic === "stuck"
        ? [
            ...stuck.map((task) => taskRow(task, question?.taskId === task.id ? `Question: ${question.text}` : task.note)),
            ...unstaffed.map((task) => taskRow(task, "No agent assigned yet.")),
          ]
        : props.topic === "agents"
          ? online.map(agentRow)
          : [{ title: "Open project", detail: "Board, agents and open questions", color: "#1E4954", open: () => props.onGo("projekt") }];
  const label = topics.find((item) => item.id === props.topic)?.label;
  return (
    <div className="drawer" role="dialog" aria-modal="true" aria-label="Project manager">
      <header style={{ display: "flex", alignItems: "center", gap: 12, padding: "20px 20px 16px", borderBottom: "1px solid var(--line)" }}>
        <div className="logo" style={{ width: 36, height: 36, borderRadius: 10 }}><Spark /></div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: 17 }}>Project manager</h2>
          <p className="mut" style={{ fontSize: 12 }}>Knows every project, task and agent</p>
        </div>
        <button type="button" className="x" aria-label="Close" onClick={props.onClose}><CloseIcon /></button>
      </header>
      <div style={{ flex: 1, overflow: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        <p className="label">Shortcut</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {topics.map((item) => (
            <button type="button" key={item.id} onClick={() => props.onTopic(item.id)} style={{ border: 0, fontSize: 13, fontWeight: 500, padding: "0 14px", minHeight: 36, borderRadius: 999, background: item.id === props.topic ? "#1A1C21" : "#EAEAEC", color: item.id === props.topic ? "#fff" : "#1A1C21" }}>{item.label}</button>
          ))}
        </div>
        <div style={{ alignSelf: "flex-end", maxWidth: "80%", background: "var(--ink)", color: "#fff", padding: "10px 14px", borderRadius: "18px 18px 4px 18px", fontSize: 15 }}>{label}</div>
        <div style={{ background: "#fff", borderRadius: "18px 18px 18px 4px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,.06)", display: "flex", flexDirection: "column", gap: 12 }}>
          <p style={{ fontSize: 15, lineHeight: 1.45 }}>{intro}</p>
          {rows.map((row) => (
            <button type="button" key={row.title} onClick={row.open} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: "var(--bg)", borderRadius: 12, border: 0, textAlign: "left", color: "var(--ink)" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", flex: "none", background: row.color }} />
              <span style={{ flex: 1 }}><b style={{ display: "block", fontSize: 14 }}>{row.title}</b><span className="mut" style={{ fontSize: 13 }}>{row.detail}</span></span>
              <span className="mut">›</span>
            </button>
          ))}
          {props.topic === "stuck" && question ? <button type="button" className="btn" style={{ alignSelf: "flex-start", background: "var(--tealBg)", color: "var(--teal)", minHeight: 40 }} onClick={props.onPing}><Bell />Ping {question.askedOf}</button> : null}
        </div>
        <p className="mut" style={{ fontSize: 12 }}>Status: live, refreshes every 3 s</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); props.onAsk(); }} style={{ padding: "14px 16px 18px", borderTop: "1px solid var(--line)", display: "flex", gap: 8, alignItems: "center" }}>
        <label htmlFor="m" className="sr">Question for the project manager</label>
        <input id="m" className="input" style={{ borderRadius: 22 }} value={props.text} onChange={(event) => props.setText(event.target.value)} placeholder="Ask about status, people, agents …" />
        <button className="btn dark" type="submit" aria-label="Send" style={{ width: 44, padding: 0 }}>↑</button>
      </form>
    </div>
  );
}

function Ping(props: { sent: boolean; urg: number; note: string; onUrg: (value: number) => void; onNote: (value: string) => void; onSend: () => void; onClose: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Ping Sara" style={{ width: 480, background: "#EAEAEC", padding: 20, display: "flex", flexDirection: "column", gap: 14, height: "fit-content" }}>
      <div style={{ background: "rgba(255,255,255,.88)", borderRadius: 18, padding: "12px 14px", display: "flex", gap: 12, boxShadow: "0 8px 30px rgba(0,0,0,.12)" }}>
        <div className="logo" style={{ width: 36, height: 36, borderRadius: 9 }}><Logo /></div>
        <div style={{ flex: 1 }}>
          <div className="mut" style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>Beyond the Terminal</span><span>now</span></div>
          <p style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Tom: OpenCode needs you</p>
          <p style={{ fontSize: 13, color: "var(--mut2)", marginTop: 2 }}>Repair requests: draft or forward? One tap is enough.</p>
        </div>
      </div>
      <p className="mut" style={{ fontSize: 12, textAlign: "center" }}>Preview: this is how it arrives for Sara</p>
      <section style={{ background: "#fff", borderRadius: 22, padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ fontSize: 20 }}>Ping Sara</h2>
          <button type="button" className="btn ghost" onClick={props.onClose}>{props.sent ? "Done" : "Cancel"}</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "var(--bg)", borderRadius: 14 }}>
          <Av name="Sara" />
          <div>
            <p style={{ fontWeight: 600 }}>Sara</p>
            <p className="small mut">Online · reply drafts with OpenCode</p>
          </div>
        </div>
        {props.sent ? (
          <>
            <p className="small yes">Ping sent at 13:49</p>
            <div style={{ alignSelf: "flex-end", maxWidth: "85%", background: "var(--ink)", color: "#fff", padding: "10px 14px", borderRadius: "18px 18px 4px 18px", fontSize: 14 }}>Hi Sara, OpenCode has been waiting on you for 2 minutes …</div>
            <div style={{ alignSelf: "flex-start", maxWidth: "85%", background: "#EEEEF0", padding: "10px 14px", borderRadius: "18px 18px 18px 4px", fontSize: 14 }}>Thanks, I'll look at it now!</div>
            <form style={{ display: "flex", gap: 8 }} onSubmit={(event) => { event.preventDefault(); props.onNote(""); }}>
              <label htmlFor="f" className="sr">Your own message</label>
              <input id="f" className="input" style={{ borderRadius: 22 }} value={props.note} onChange={(event) => props.onNote(event.target.value)} placeholder="Your own message to Sara …" />
              <button className="btn dark" type="submit">Send</button>
            </form>
          </>
        ) : (
          <>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <label htmlFor="msg" style={{ fontSize: 13, fontWeight: 600 }}>Automatic message with a tip</label>
                <span className="mut" style={{ fontSize: 12 }}>suggested by the manager</span>
              </div>
              <textarea id="msg" rows={5} className="input" style={{ width: "100%", padding: 12, lineHeight: 1.45, resize: "none" }} defaultValue="Hi Sara, OpenCode has been waiting on you for 2 minutes. Question: answer repair requests as a draft, or forward them to the caretaker? Tip: in the knowledge base, repairs have always gone to the caretaker." />
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Urgency</p>
              <div role="group" aria-label="Urgency" style={{ display: "flex", background: "var(--line)", borderRadius: 10, padding: 2 }}>
                {["Later", "Soon", "Now"].map((label, index) => (
                  <button type="button" key={label} className="seg" onClick={() => props.onUrg(index)} style={{ borderRadius: 8, minHeight: 34, fontSize: 13, background: props.urg === index ? "#fff" : "transparent", fontWeight: props.urg === index ? 600 : 400 }}>{label}</button>
                ))}
              </div>
            </div>
            <button type="button" className="btn dark" style={{ width: "100%", fontSize: 15 }} onClick={props.onSend}>Send ping</button>
          </>
        )}
      </section>
    </div>
  );
}

const QRR: Record<QrRole, [string, string, string]> = {
  team: ["Team", "Join as a team member", "Full view with the board, agents and questions. After the scan you only pick who you are."],
  kunde: ["Client", "Open the customer portal", "Simpler view without an account: progress, questions forwarded to the client, and messages to the team."],
  view: ["View only", "View only, for example on a projector", "Live board without editing. Made for the demo on the big screen."],
};

function QrPanel(props: { role: QrRole; copied: boolean; onRole: (role: QrRole) => void; onCopy: () => void; onClose: () => void; onPhone: () => void }) {
  const role = QRR[props.role];
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="QR shortcut" style={{ width: 560, background: "var(--ink)", color: "#fff", padding: 32, display: "flex", flexDirection: "column", gap: 22, overflowX: "hidden", height: "fit-content" }}>
      <div aria-hidden="true" style={{ position: "absolute", width: 480, height: 480, left: 40, top: 100, borderRadius: "50%", background: "conic-gradient(from 0deg, transparent, rgba(94,138,107,.18), transparent 30%)", animation: "spinbg 14s linear infinite", pointerEvents: "none" }} />
      <header style={{ position: "relative", display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div>
          <p className="label" style={{ color: "var(--blue)" }}>QR shortcut</p>
          <h2 style={{ marginTop: 6, fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Lindenhof on a phone.<br /><span style={{ color: "#9EA2A6" }}>Scan and join in.</span></h2>
        </div>
        <button type="button" className="x" aria-label="Close" onClick={props.onClose} style={{ background: "rgba(255,255,255,.08)", color: "#fff" }}><CloseIcon /></button>
      </header>
      <div role="group" aria-label="Access for" style={{ position: "relative", display: "flex", gap: 4, background: "rgba(255,255,255,.08)", borderRadius: 999, padding: 4 }}>
        {(Object.keys(QRR) as QrRole[]).map((key) => (
          <button type="button" key={key} className="seg" onClick={() => props.onRole(key)} style={{ background: key === props.role ? "#fff" : "transparent", color: key === props.role ? "#1A1C21" : "#DEE3E2", fontWeight: key === props.role ? 600 : 500 }}>{QRR[key][0]}</button>
        ))}
      </div>
      <div style={{ position: "relative", alignSelf: "center", width: 280, height: 280, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: 36, border: "2px solid rgba(188,203,219,.6)", animation: "ring 2.4s ease-out infinite" }} />
        <div style={{ position: "relative", width: 248, height: 248, background: "#fff", borderRadius: 28, padding: 22, boxShadow: "0 30px 80px rgba(0,0,0,.45)" }}>
          <QrCode size={204} label="QR code for the Lindenhof project" />
          <div style={{ position: "absolute", left: "50%", top: "50%", width: 44, height: 44, margin: "-22px 0 0 -22px", borderRadius: 12, background: "var(--ink)", border: "4px solid #fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Logo size={18} /></div>
          <div aria-hidden="true" style={{ position: "absolute", left: 14, right: 14, height: 3, borderRadius: 2, background: "var(--green)", boxShadow: "0 0 18px 4px rgba(94,138,107,.6)", animation: "scan 2.8s ease-in-out infinite" }} />
        </div>
      </div>
      <div style={{ position: "relative", textAlign: "center" }} key={props.role}>
        <p style={{ fontSize: 17, fontWeight: 600 }}>{role[1]}</p>
        <p style={{ margin: "4px auto 0", fontSize: 14, color: "#C9CCCF", maxWidth: 400, lineHeight: 1.45 }}>{role[2]}</p>
      </div>
      <div style={{ position: "relative", display: "flex", gap: 8, alignItems: "center", background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", borderRadius: 999, padding: "4px 4px 4px 18px" }}>
        <span style={{ flex: 1, fontSize: 14, color: "#DEE3E2", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>beyond-the-terminal.app/p/lindenhof</span>
        <button type="button" className="btn white" onClick={props.onCopy}>{props.copied ? "Copied ✓" : "Copy link"}</button>
      </div>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 10 }}>
        <p className="label" style={{ color: "#9EA2A6" }}>Last scanned</p>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14 }}><Av name="Tom" small online={false} /><span style={{ flex: 1 }}>Tom joined · iPhone</span><span style={{ color: "#9EA2A6" }}>1 min ago</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14 }}><Av name="Sara" small online={false} /><span style={{ flex: 1 }}>Sara joined · Android</span><span style={{ color: "#9EA2A6" }}>4 min ago</span></div>
      </div>
      <p style={{ position: "relative", fontSize: 12, color: "#9EA2A6", textAlign: "center" }}>
        Code is valid for 24 hours · can be revoked any time · <button type="button" onClick={props.onPhone} style={{ background: "none", border: 0, color: "var(--blue)", fontSize: 12, padding: 0, textDecoration: "underline" }}>Phone preview</button>
      </p>
    </div>
  );
}

function Chip({ k, text }: { k: Status; text?: string }) {
  return <span className="chip" style={{ background: ST[k].bg, color: ST[k].fg }}>{text || ST[k].label}</span>;
}

function personColor(name: string) {
  return name in P ? P[name as Person].c : "#8A8F94";
}

function Av({ name, small, online = true }: { name: string; small?: boolean; online?: boolean }) {
  return (
    <div className={`av ${small ? "s" : ""}`} style={{ background: personColor(name) }}>
      {name[0]}
      {online ? <span className="on-dot" /> : null}
    </div>
  );
}

function Logo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M5 7l5 5-5 5M13 17h6" />
    </svg>
  );
}

function Spark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z" />
      <path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </svg>
  );
}

function Bell() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 003.4 0" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function QrIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z" />
    </svg>
  );
}

function Cursor({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 2l7 19 2.6-8.4L21 10z" fill={color} stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}

function QrCode({ size, label }: { size: number; label?: string }) {
  return (
    <svg viewBox="0 0 33 33" width={size} height={size} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} shapeRendering="crispEdges">
      <path fill="#1A1C21" d={QR} />
    </svg>
  );
}
