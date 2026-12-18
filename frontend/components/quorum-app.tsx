"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Board, BoardTask } from "@/lib/board";
import data from "@/lib/quorum-data.json";
import { QuorumMobile } from "@/components/quorum-mobile";
import { QuorumExtra } from "@/components/quorum-extra";
import { designPage, extraKind, hashToPath } from "@/lib/quorum-routes";
import { answerFor, applyFixes, closeOpenDialog, focusDialog, memberFromName, type PingMember, type QuoTurn } from "@/lib/quorum-fixes";

type Scope = Record<string, unknown>;

type DesignPage = {
  css: string;
  tpl: string;
  code: string;
  title: string;
  w: number;
  h: number;
  fill: boolean;
};

type DesignData = {
  order: string[];
  C: Record<string, DesignPage>;
};

const design = data as DesignData;

let liveBoard: Board | null = null;

const PERSON_COLOR: Record<string, string> = {
  Lena: "#1E4954",
  Tom: "#5B6B82",
  Sara: "#8A6A4F",
};

const STATUS_CHIP: Record<BoardTask["st"], [string, string, string]> = {
  up_next: ["#EEEEF0", "#48484A", "Up next"],
  in_progress: ["#DEE3E2", "#1E4954", "In progress"],
  needs_input: ["#F3E9D6", "#7A4E12", "Needs input"],
  done: ["#C3CDC6", "#2F5A3D", "Done"],
};

function questionFields(board: Board) {
  const question = board.question;
  return {
    questionText: question?.text ?? "No open question.",
    questionMeta: question
      ? `${question.asker} asks ${question.askedOf} · ${question.taskTitle}`
      : "No open question",
    taskTitle: question?.taskTitle ?? board.projectName,
    taskMeta: question ? `${question.askedOf} with ${question.asker}` : "",
    clientRequest: board.clientRequest,
    options: (question?.options ?? []).map((label, index) => ({
      label,
      style: index === 0 ? "background:#1A1C21;color:#fff" : "background:#EAEAEC;color:#1A1C21",
    })),
    open: Boolean(question),
    showQ: Boolean(question),
    answered: !question,
    totalCount: board.total,
    doneCount: board.done,
    openCount: question ? 1 : 0,
    openColor: question ? "#7A4E12" : "#1A1C21",
  };
}

function taskCard(task: BoardTask) {
  const chip = STATUS_CHIP[task.st];
  return {
    title: task.title,
    person: task.person,
    agent: task.agent,
    initial: task.person[0] ?? "?",
    color: PERSON_COLOR[task.person] ?? "#1E4954",
    note: task.note,
    noteBg: chip[0],
    noteFg: chip[1],
    shadow: task.st === "needs_input" ? "0 0 0 2px #C98A2B" : "0 1px 2px rgba(0,0,0,.06)",
  };
}

function applyBoard(name: string, vals: Scope, board: Board | null): Scope {
  if (!board) return vals;
  const shared = questionFields(board);
  if (name === "Main") {
    const ping = (vals.team as { ping?: () => void }[] | undefined)?.[0]?.ping ?? (() => undefined);
    return {
      ...vals,
      ...shared,
      team: board.agents.map((agent) => {
        const chip = STATUS_CHIP[agent.status];
        return {
          name: agent.owner,
          initial: agent.owner[0] ?? "?",
          color: PERSON_COLOR[agent.owner] ?? "#1E4954",
          agent: agent.kind,
          doing: agent.now,
          bg: chip[0],
          fg: chip[1],
          status: chip[2],
          ping,
        };
      }),
      feed: board.events.map((event) => ({ t: event.time, text: event.text, c: event.color })),
    };
  }
  if (name === "Projekt") {
    const columns: [BoardTask["st"], string, string][] = [
      ["up_next", "Up next", "#8A8F94"],
      ["in_progress", "In progress", "#1E4954"],
      ["needs_input", "Needs input", "#C98A2B"],
      ["done", "Done", "#5E8A6B"],
    ];
    return {
      ...vals,
      ...shared,
      cols: columns.map(([status, label, color]) => {
        const tasks = board.tasks.filter((task) => task.st === status).map(taskCard);
        return { label, color, tasks, n: tasks.length };
      }),
      agents: board.agents.map((agent) => ({
        kind: agent.kind,
        owner: agent.owner,
        dot: agent.online ? "#5E8A6B" : "#C9CCCF",
        task: agent.task,
        now: agent.now,
        seen: agent.seen,
      })),
    };
  }
  if (name === "Aufgabe") {
    const focus = board.question
      ? board.agents.find((agent) => agent.task === board.question?.taskTitle)
      : board.agents.find((agent) => agent.task !== "No task");
    return {
      ...vals,
      ...shared,
      stLabel: board.question ? "Needs input" : "In progress",
      stBg: board.question ? "#F3E9D6" : "#DEE3E2",
      stFg: board.question ? "#7A4E12" : "#1E4954",
      nowText: focus ? `${focus.kind}: “${focus.now}”` : "No agent is waiting.",
      events: board.events.map((event) => {
        const split = event.text.split(": ");
        return {
          t: event.time,
          who: split.length > 1 ? split[0] : "Project",
          text: split.length > 1 ? split.slice(1).join(": ") : event.text,
          c: event.color,
        };
      }),
    };
  }
  if (name === "Manager") {
    const asked = String(vals.asked ?? "");
    let intro = "The people and agents on this project:";
    let rows = board.agents.map((agent) => ({
      a: `${agent.owner} · ${agent.kind}`,
      b: `${agent.task}. ${agent.now}`,
      c: agent.online ? "#1E4954" : "#8A8F94",
              href: "/projects/lindenhof",
    }));
    if (asked.startsWith("Where")) {
      intro = board.question ? "One spot needs a person right now:" : "Nothing is waiting on a person.";
      rows = [
        ...(board.question
          ? [{
              a: `${board.question.taskTitle} (${board.question.askedOf}, ${board.question.asker})`,
              b: board.question.text,
              c: "#C98A2B",
              href: "/tasks",
            }]
          : []),
        ...board.tasks
          .filter((task) => task.st === "up_next")
          .map((task) => ({
            a: task.title,
            b: `${task.person} · ${task.agent}`,
            c: "#8A8F94",
              href: "/projects/lindenhof",
          })),
      ];
    } else if (asked.startsWith("Tom")) {
      const tom = board.agents.filter((agent) => agent.owner === "Tom");
      intro = tom.length ? "Tom's agents:" : "Tom has no agent on this project.";
      rows = tom.map((agent) => ({
        a: agent.kind,
        b: `${agent.online ? "Online" : "Offline"} · ${agent.task} · ${agent.now}`,
        c: agent.online ? "#5E8A6B" : "#C9CCCF",
              href: "/projects/lindenhof",
      }));
    } else if (asked.includes("status")) {
      intro = `${board.projectName} for ${board.client}: ${board.done} of ${board.total} tasks done.`;
      rows = [{ a: "Open project", b: board.clientRequest, c: "#1E4954", href: "/projects/lindenhof" }];
    }
    return { ...vals, ...shared, intro, rows, hasAction: Boolean(board.question) && asked.startsWith("Where") };
  }
  if (name === "Kunde") {
    const mark: Record<BoardTask["st"], [string, string, string, string]> = {
      done: ["#5E8A6B", "#2F5A3D", "Done", "✓"],
      in_progress: ["#1E4954", "#1E4954", "In progress", "•"],
      needs_input: ["#C98A2B", "#7A4E12", "Waiting for a decision", "?"],
      up_next: ["#C9CCCF", "#6A6F74", "Up next", ""],
    };
    const steps = board.tasks.map((task) => {
      const style = mark[task.st];
      return { title: task.title, bg: style[0], fg: style[1], label: style[2], mark: style[3] };
    });
    const options = board.question?.options ?? [];
    const live = {
      request: board.clientRequest,
      steps,
      q: board.question?.text ?? "",
      qFrom: board.question?.askedOf ?? "Sara",
      a1: options[0] ?? "",
      a2: options[1] ?? "",
      hasQ: Boolean(board.question),
      answered: !board.question,
      showQ: Boolean(board.question),
      doneText: `${board.done} of ${board.total} steps done`,
      pct: board.progress,
    };
    const clients = Array.isArray(vals.clients)
      ? (vals.clients as Scope[]).map((client, index) =>
          index === 0 ? { ...client, hasQ: live.hasQ, pct: live.pct, doneText: live.doneText } : client,
        )
      : vals.clients;
    const cur =
      vals.cur && typeof vals.cur === "object" && String((vals.cur as Scope).slug ?? "") === "lindenhof"
        ? { ...(vals.cur as Scope), ...live }
        : vals.cur;
    const openQ = Array.isArray(clients)
      ? (clients as Scope[]).filter((client) => client.hasQ).length
      : vals.openQ;
    return {
      ...vals,
      ...shared,
      clients,
      cur,
      openQ,
      done: !board.question,
      steps,
    };
  }
  if (name === "Projekte") {
    const statusKey: Record<BoardTask["st"], string> = {
      up_next: "up",
      in_progress: "prog",
      needs_input: "input",
      done: "done",
    };
    const chip: Record<BoardTask["st"], [string, string, string]> = {
      up_next: ["Up next", "#8A8F94", "#565B60"],
      in_progress: ["In progress", "#1E4954", "#1E4954"],
      needs_input: ["Needs input", "#C98A2B", "#7A4E12"],
      done: ["Done", "#5E8A6B", "#2F5A3D"],
    };
    const liveTasks = board.tasks.map((task) => {
      const tone = chip[task.st];
      return {
        title: task.title,
        person: task.person,
        agent: task.agent,
        initial: task.person[0] ?? "?",
        color: PERSON_COLOR[task.person] ?? "#1E4954",
        status: tone[0],
        dot: tone[1],
        fg: tone[2],
        ring: task.st === "needs_input" ? "0 0 0 2px #C98A2B" : "0 0 0 1px #EAEAEC",
        note: task.note,
        hasNote: Boolean(task.note),
        s: statusKey[task.st],
      };
    });
    const patch = (project: Scope) => {
      if (!String(project.client ?? "").includes("Lindenhof")) return project;
      return {
        ...project,
        title: board.projectName === "Email module" ? project.title : board.projectName,
        tasks: liveTasks,
        pct: board.progress,
        doneText: `${board.done} of ${board.total} tasks done`,
        hasQ: Boolean(board.question),
      };
    };
    return {
      ...vals,
      ...shared,
      shown: Array.isArray(vals.shown) ? (vals.shown as Scope[]).map(patch) : vals.shown,
    };
  }
  return { ...vals, ...shared };
}

class DCLogic {
  props: Record<string, unknown>;
  state: Record<string, unknown>;
  __render?: () => void;
  __name?: string;
  __kids?: Record<number, DCLogic>;

  constructor(props?: Record<string, unknown>) {
    this.props = props || {};
    this.state = {};
  }

  setState(patch: Record<string, unknown>) {
    this.state = Object.assign({}, this.state, patch);
    this.__render?.();
  }
}

const classes: Record<string, new (props?: Record<string, unknown>) => DCLogic & { renderVals?: () => Scope }> = {};

function getClass(name: string) {
  if (!classes[name]) {
    const page = design.C[name];
    classes[name] = new Function("DCLogic", `${page.code}\n;return Component;`)(DCLogic) as (typeof classes)[string];
  }
  return classes[name];
}

function evaluate(expr: string, scope: Scope) {
  const keys = Object.keys(scope);
  try {
    return new Function(...keys, `"use strict"; return (${expr});`)(...keys.map((key) => scope[key]));
  } catch {
    return undefined;
  }
}

const expr = /\{\{\s*([\s\S]+?)\s*\}\}/g;

function interp(value: string, scope: Scope) {
  const whole = value.match(/^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/);
  if (whole) return evaluate(whole[1], scope);
  return value.replace(expr, (_, part: string) => {
    const result = evaluate(part, scope);
    return result == null ? "" : String(result);
  });
}

const templates: Record<string, HTMLTemplateElement> = {};

function templateOf(name: string) {
  if (!templates[name]) {
    const template = document.createElement("template");
    template.innerHTML = design.C[name].tpl;
    templates[name] = template;
  }
  return templates[name];
}

function camel(name: string) {
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

type Host = HTMLElement & {
  __h?: Record<string, (event: Event) => void>;
  __bound?: Record<string, number>;
  __kid?: DCLogic;
};

function bind(el: Host, type: string, onClick: (event: Event, el: Host) => void) {
  el.__bound = el.__bound || {};
  if (el.__bound[type]) return;
  el.__bound[type] = 1;
  el.addEventListener(type, (event) => {
    if (type === "click") onClick(event, el);
    el.__h?.[type]?.(event);
  });
}

function proc(
  node: Node,
  scope: Scope,
  parent: Node,
  inst: DCLogic,
  counter: { n: number },
  onClick: (event: Event, el: Host) => void,
) {
  if (node.nodeType === Node.TEXT_NODE) {
    const value = node.nodeValue || "";
    parent.appendChild(document.createTextNode(value.includes("{{") ? String(interp(value, scope) ?? "") : value));
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const source = node as Element;
  const tag = source.localName;
  if (tag === "sc-for") {
    const list = (interp(source.getAttribute("list") || "", scope) as unknown[]) || [];
    const as = source.getAttribute("as") || "item";
    list.forEach((item, index) => {
      const next = Object.create(scope) as Scope;
      next[as] = item;
      next.index = index;
      source.childNodes.forEach((child) => proc(child, next, parent, inst, counter, onClick));
    });
    return;
  }
  if (tag === "sc-if") {
    if (interp(source.getAttribute("value") || "", scope)) {
      source.childNodes.forEach((child) => proc(child, scope, parent, inst, counter, onClick));
    }
    return;
  }
  if (tag === "dc-import") {
    const name = source.getAttribute("name") || "";
    const props: Record<string, unknown> = {};
    for (const attr of Array.from(source.attributes)) {
      if (attr.name === "name" || attr.name.startsWith("hint-")) continue;
      props[camel(attr.name)] = attr.value.includes("{{") ? interp(attr.value, scope) : attr.value;
    }
    const host = document.createElement("div") as Host;
    host.style.cssText = `display:block;height:${String(props.h || "auto")}`;
    const index = counter.n++;
    inst.__kids = inst.__kids || {};
    let kid = inst.__kids[index];
    if (!kid || kid.__name !== name) {
      kid = new (getClass(name))(props);
      kid.__name = name;
      kid.__kids = {};
      inst.__kids[index] = kid;
    } else {
      kid.props = props;
    }
    host.__kid = kid;
    parent.appendChild(host);
    return;
  }
  const el = source.cloneNode(false) as Host;
  for (const attr of Array.from(el.attributes)) {
    if (!attr.value.includes("{{")) continue;
    if (attr.name.startsWith("on")) {
      el.removeAttribute(attr.name);
      const fn = interp(attr.value, scope);
      if (typeof fn === "function") {
        const type = attr.name.slice(2).toLowerCase();
        el.__h = el.__h || {};
        el.__h[type] = fn as (event: Event) => void;
        bind(el, type, onClick);
      }
    } else {
      const value = interp(attr.value, scope);
      if (value === false || value == null) el.removeAttribute(attr.name);
      else el.setAttribute(attr.name, String(value));
    }
  }
  const kids = source.localName === "template" ? (source as HTMLTemplateElement).content.childNodes : source.childNodes;
  kids.forEach((child) => proc(child, scope, el, inst, counter, onClick));
  parent.appendChild(el);
}

function morph(current: Node, next: Node) {
  const before = Array.from(current.childNodes);
  const after = Array.from(next.childNodes);
  for (let i = 0; i < after.length; i++) {
    const oldNode = before[i];
    const newNode = after[i];
    if (!oldNode) {
      current.appendChild(newNode);
      continue;
    }
    const oldHost = oldNode as Host;
    const newHost = newNode as Host;
    if (oldNode.nodeType !== newNode.nodeType || oldNode.nodeName !== newNode.nodeName || ((oldHost.__kid || newHost.__kid) && oldHost.__kid !== newHost.__kid)) {
      current.replaceChild(newNode, oldNode);
      continue;
    }
    if (oldNode.nodeType === Node.TEXT_NODE) {
      if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue;
      continue;
    }
    if (oldNode.nodeType !== Node.ELEMENT_NODE) continue;
    if (oldHost.__kid) continue;
    for (const attr of Array.from(oldHost.attributes)) {
      if (attr.name === "open" && oldHost.localName === "details") continue;
      if (!newHost.hasAttribute(attr.name)) oldHost.removeAttribute(attr.name);
    }
    for (const attr of Array.from(newHost.attributes)) {
      if (oldHost.getAttribute(attr.name) !== attr.value) oldHost.setAttribute(attr.name, attr.value);
    }
    oldHost.__h = newHost.__h;
    if (newHost.__h) {
      for (const type of Object.keys(newHost.__h)) bind(oldHost, type, () => undefined);
    }
    if (oldHost.localName === "style") {
      if (oldHost.textContent !== newHost.textContent) oldHost.textContent = newHost.textContent;
      continue;
    }
    morph(oldHost, newHost);
  }
  for (let i = before.length - 1; i >= after.length; i--) current.removeChild(before[i]);
}

let afterRender: ((root: HTMLElement | ShadowRoot) => void) | null = null;

function renderInto(name: string, inst: DCLogic & { renderVals?: () => Scope }, root: HTMLElement | ShadowRoot, withCss: boolean, onClick: (event: Event, el: Host) => void) {
  let vals: Scope = {};
  try {
    vals = inst.renderVals ? inst.renderVals() : {};
  } catch (error) {
    console.error(name, error);
  }
  vals = applyBoard(name, vals, liveBoard);
  const frag = document.createElement("div");
  if (withCss) {
    const style = document.createElement("style");
    style.textContent = `:host{font-family:"Instrument Sans",ui-sans-serif,system-ui,sans-serif}${design.C[name].css}`;
    frag.appendChild(style);
  }
  const counter = { n: 0 };
  templateOf(name).content.childNodes.forEach((child) => proc(child, vals, frag, inst, counter, onClick));
  morph(root, frag);
  root.querySelectorAll("*").forEach((node) => {
    const host = node as Host;
    if (!host.__kid) return;
    const kid = host.__kid as DCLogic & { renderVals?: () => Scope };
    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    kid.__render = () => renderInto(kid.__name || "", kid, shadow, true, onClick);
    kid.__render();
  });
  afterRender?.(root);
}

function pageName(pathname: string) {
  const fromPath = designPage(pathname);
  if (fromPath && design.C[fromPath]) return fromPath;
  const name = window.location.hash.slice(1).split("#")[0];
  return design.C[name] ? name : "Main";
}

function answerFromClick(event: Event) {
  const target = event.target as HTMLElement | null;
  const button = target?.closest("button");
  if (!button) return "";
  const stored = button.getAttribute("data-answer")?.trim();
  if (stored) return stored;
  const label = (button.textContent || "").replace(/\s+/g, " ").trim();
  if (liveBoard?.question?.options.includes(label)) return label;
  if (label === "Send") {
    const input = document.getElementById("own") as HTMLInputElement | null;
    return input?.value.trim() || "";
  }
  return "";
}

function subscribeMobile(onChange: () => void) {
  const media = window.matchMedia("(max-width: 800px)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function mobileSnapshot() {
  return window.matchMedia("(max-width: 800px)").matches;
}

export function QuorumApp({
  board,
  answered,
  onAnswer,
}: {
  board: Board;
  answered: boolean;
  onAnswer: (text: string) => void;
}) {
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, () => false);
  const pathname = usePathname() || "/";
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const answeredRef = useRef(answered);
  const answerRef = useRef(onAnswer);
  const boardRef = useRef(board);
  const redraw = useRef<(() => void) | null>(null);
  const extra = extraKind(pathname);
  useEffect(() => {
    answeredRef.current = answered;
    answerRef.current = onAnswer;
  }, [answered, onAnswer]);

  useEffect(() => {
    const next = hashToPath(window.location.hash);
    if (next) router.replace(next);
  }, [router]);

  useEffect(() => {
    if (mobile || extra) return;
    liveBoard = boardRef.current;
    const root = stage.current;
    if (!root) return;
    let inst: (DCLogic & { renderVals?: () => Scope }) | null = null;
    const fix = {
      answered: answeredRef.current,
      ping: null as PingMember | null,
      quo: null as QuoTurn | null,
      urgency: "Soon",
    };
    let lastFocus: HTMLElement | null = null;
    let overlayOpen = false;

    function applyAnswered() {
      if (!inst) return;
      fix.answered = answeredRef.current;
      if (answeredRef.current) {
        inst.state = { ...inst.state, answered: true, done: true };
      } else if (inst.state.answered || inst.state.done) {
        const next = { ...inst.state };
        delete next.answered;
        delete next.done;
        inst.state = next;
      }
    }

    function openQuo(question: string) {
      fix.quo = answerFor(question, answeredRef.current);
      inst?.setState({ ov: "manager" });
    }

    function askQuo(question: string) {
      fix.quo = answerFor(question, answeredRef.current);
      inst?.__render?.();
    }

    function runFixes() {
      if (!root) return;
      applyFixes(root, fix, { openQuo, askQuo });
      const open = Boolean(root.querySelector("[role='dialog']"));
      if (open && !overlayOpen) {
        lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        window.setTimeout(() => focusDialog(root), 0);
      }
      if (!open && overlayOpen) lastFocus?.focus();
      overlayOpen = open;
    }

    function show() {
      const name = pageName(pathname);
      const page = design.C[name];
      let style = document.getElementById("quorum-page");
      if (!style) {
        style = document.createElement("style");
        style.id = "quorum-page";
        document.head.appendChild(style);
      }
      style.textContent = page.css;
      const small = !page.fill;
      document.body.style.background = small ? "#E4E5E7" : "#F4F4F5";
      root!.style.width = small ? `${page.w}px` : "";
      root!.style.minHeight = small ? `${page.h}px` : "";
      root!.style.margin = small ? "40px auto" : "";
      root!.style.boxShadow = small ? "0 20px 60px rgba(26,28,33,.15)" : "";
      root!.style.borderRadius = small ? "12px" : "";
      root!.style.overflow = small ? "hidden" : "";
      root!.style.background = small ? "#fff" : "";
      root!.replaceChildren();
      inst = new (getClass(name))({});
      inst.__kids = {};
      applyAnswered();
      const onClick = (event: Event) => {
        const text = answerFromClick(event);
        if (text) answerRef.current(text);
      };
      afterRender = () => runFixes();
      inst.__render = () => {
        applyAnswered();
        renderInto(name, inst!, root!, false, onClick);
      };
      redraw.current = () => inst?.__render?.();
      inst.__render();
      document.title = `${page.title} · Quorum`;
      const hash = window.location.hash.slice(1);
      if (hash) window.setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 0);
      else window.scrollTo(0, 0);
    }

    function onDocClick(event: MouseEvent) {
      const path = event.composedPath();
      const button = path.find((node) => node instanceof HTMLButtonElement) as HTMLButtonElement | undefined;
      const pingName = button?.getAttribute("aria-label") || "";
      if (pingName.startsWith("Ping ")) {
        fix.ping = memberFromName(pingName.slice(5), answeredRef.current);
      } else if (button && (button.textContent || "").includes("Ping the team")) {
        fix.ping = memberFromName("Sara", answeredRef.current);
      } else if (button && (button.textContent || "").trim() === "Ping Sara") {
        fix.ping = memberFromName("Sara", answeredRef.current);
      }
      const chip = button ? (button.textContent || "").replace(/\s+/g, " ").trim() : "";
      if (chip && ["Who is working on what?", "Where are we stuck?", "Which agents is Tom running?", "Lindenhof status in 3 sentences", "Ask Quo"].some((label) => chip.includes(label) || label === chip)) {
        fix.quo = answerFor(chip === "Ask Quo" || chip.includes("your project manager") ? "Who is working on what?" : chip, answeredRef.current);
      }
      const link = path.find((node) => node instanceof HTMLAnchorElement) as HTMLAnchorElement | undefined;
      const href = link?.getAttribute("href") || "";
      if (href === "#qr") {
        event.preventDefault();
        inst?.setState({ ov: "qr" });
        return;
      }
      if (!href.startsWith("/") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link?.target === "_blank") return;
      event.preventDefault();
      router.push(href);
    }

    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || !root) return;
      if (!root.querySelector("[role='dialog']")) return;
      event.preventDefault();
      closeOpenDialog(root);
    }

    show();
    document.addEventListener("click", onDocClick, true);
    window.addEventListener("keydown", onKey);
    return () => {
      afterRender = null;
      document.removeEventListener("click", onDocClick, true);
      window.removeEventListener("keydown", onKey);
      document.getElementById("quorum-page")?.remove();
      document.body.style.background = "";
    };
  }, [mobile, extra, pathname, router]);

  useEffect(() => {
    boardRef.current = board;
    liveBoard = board;
    redraw.current?.();
  }, [answered, board]);

  if (mobile) return <QuorumMobile answered={answered} onAnswer={onAnswer} pathname={pathname} />;
  if (extra) return <QuorumExtra pathname={pathname} answered={answered} />;
  return <div ref={stage} />;
}
