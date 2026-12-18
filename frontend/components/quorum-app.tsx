"use client";

import { useEffect, useRef } from "react";
import type { Board, BoardTask } from "@/lib/board";
import data from "@/lib/quorum-data.json";

type Scope = Record<string, unknown>;

export type ChatTurn = { role: "user" | "manager"; text: string };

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
let liveTurns: ChatTurn[] = [];
let liveSending = false;
let liveAsk: ((text: string) => void) | null = null;

const MANAGER_PROMPTS = [
  "Who is working on what?",
  "Where are we stuck?",
  "Which agents is Tom running?",
  "Lindenhof status in 3 sentences",
];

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
    const lastUser = [...liveTurns].reverse().find((turn) => turn.role === "user");
    const lastManager = [...liveTurns].reverse().find((turn) => turn.role === "manager");
    const intro = liveSending
      ? "Reading tasks, agents, and open questions…"
      : (lastManager?.text ??
        "Ask about status, people, or agents. I can also answer a question, assign a task, or leave a note.");
    return {
      ...vals,
      ...shared,
      asked: lastUser?.text ?? "Ask a question",
      intro,
      rows: [],
      hasAction: false,
      qs: MANAGER_PROMPTS.map((label) => ({
        label,
        bg: lastUser?.text === label ? "#1A1C21" : "#EAEAEC",
        fg: lastUser?.text === label ? "#fff" : "#1A1C21",
        pick: () => liveAsk?.(label),
      })),
    };
  }
  if (name === "Kunde") {
    const mark: Record<BoardTask["st"], [string, string, string, string]> = {
      done: ["#5E8A6B", "#2F5A3D", "Done", "✓"],
      in_progress: ["#1E4954", "#1E4954", "In progress", "•"],
      needs_input: ["#C98A2B", "#7A4E12", "Waiting for a decision", "?"],
      up_next: ["#C9CCCF", "#6A6F74", "Up next", ""],
    };
    return {
      ...vals,
      ...shared,
      done: !board.question,
      steps: board.tasks.map((task) => {
        const style = mark[task.st];
        return { title: task.title, bg: style[0], fg: style[1], label: style[2], mark: style[3] };
      }),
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

function appendInline(parent: HTMLElement, text: string) {
  for (const part of text.split(/(\*\*[^*]+\*\*)/g)) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const strong = document.createElement("strong");
      strong.textContent = part.slice(2, -2);
      parent.appendChild(strong);
    } else {
      parent.appendChild(document.createTextNode(part));
    }
  }
}

function fillReply(target: HTMLElement, text: string) {
  target.replaceChildren();
  const lines = text.replace(/\r/g, "").split("\n");
  let list: HTMLUListElement | null = null;
  const flush = () => {
    if (!list) return;
    target.appendChild(list);
    list = null;
  };
  for (const line of lines) {
    const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (bullet) {
      if (!list) {
        list = document.createElement("ul");
        list.style.cssText = "margin:8px 0 0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:6px";
      }
      const item = document.createElement("li");
      item.style.cssText = "font-size:14px;line-height:1.45";
      appendInline(item, bullet[1]);
      list.appendChild(item);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const paragraph = document.createElement("p");
    paragraph.style.cssText = "margin:8px 0 0;font-size:14px;line-height:1.45";
    appendInline(paragraph, line.trim());
    target.appendChild(paragraph);
  }
  flush();
  const first = target.firstElementChild as HTMLElement | null;
  if (first) first.style.marginTop = "0";
}

function bubble(role: "user" | "manager", text: string) {
  const wrap = document.createElement("div");
  wrap.style.cssText = role === "user"
    ? "align-self:flex-end;max-width:86%;background:#1A1C21;color:#fff;padding:10px 14px;border-radius:18px 18px 4px 18px;font-size:15px;line-height:1.4"
    : "align-self:stretch;background:#fff;border-radius:18px 18px 18px 4px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,.06)";
  if (role === "user") wrap.textContent = text;
  else fillReply(wrap, text);
  return wrap;
}

function paintChat(root: HTMLElement | ShadowRoot) {
  const wrap = [...root.children].find((node) => node instanceof HTMLElement && node.tagName === "DIV") as HTMLElement | undefined;
  const scroll = wrap?.children[1] as HTMLElement | undefined;
  const asked = scroll?.children[2] as HTMLElement | undefined;
  const card = scroll?.children[3] as HTMLElement | undefined;
  if (!scroll || !asked || !card) return;
  asked.style.display = "none";
  card.replaceChildren();
  card.style.cssText = "display:flex;flex-direction:column;gap:10px;background:transparent;box-shadow:none;padding:0";
  if (liveTurns.length === 0 && !liveSending) {
    card.appendChild(bubble("manager", "Ask about status, people, or agents. I can also answer a question, assign a task, or leave a note."));
  }
  for (const turn of liveTurns) card.appendChild(bubble(turn.role, turn.text));
  if (liveSending) {
    const wait = document.createElement("div");
    wait.style.cssText = "align-self:stretch;background:#fff;border-radius:18px 18px 18px 4px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,.06);display:flex;align-items:center;gap:10px;color:#6A6F74;font-size:14px";
    const dots = document.createElement("span");
    dots.setAttribute("aria-hidden", "true");
    dots.style.cssText = "display:inline-flex;gap:4px";
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:#1E4954;opacity:.35;animation:mgrdot 1s ${i * 0.15}s ease-in-out infinite`;
      dots.appendChild(dot);
    }
    const label = document.createElement("span");
    label.textContent = "Reading tasks, agents, and open questions…";
    wait.append(dots, label);
    card.appendChild(wait);
  }
  if (!root.querySelector("#mgr-chat-style")) {
    const style = document.createElement("style");
    style.id = "mgr-chat-style";
    style.textContent = "@keyframes mgrdot{50%{opacity:1;transform:translateY(-2px)}}";
    root.appendChild(style);
  }
  const latestUser = [...card.children].reverse().find((node) => node instanceof HTMLElement && node.style.alignSelf === "flex-end") as HTMLElement | undefined;
  scroll.scrollTop = latestUser ? Math.max(0, latestUser.offsetTop - 8) : scroll.scrollHeight;
}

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
  if (name === "Manager") paintChat(root);
  root.querySelectorAll("*").forEach((node) => {
    const host = node as Host;
    if (!host.__kid) return;
    const kid = host.__kid as DCLogic & { renderVals?: () => Scope };
    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    kid.__render = () => renderInto(kid.__name || "", kid, shadow, true, onClick);
    kid.__render();
  });
}

function pageName() {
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

function fieldById(id: string): HTMLInputElement | null {
  const visit = (root: Document | ShadowRoot): HTMLInputElement | null => {
    const direct = root.getElementById(id);
    if (direct instanceof HTMLInputElement) return direct;
    for (const node of Array.from(root.querySelectorAll("*"))) {
      const shadow = (node as HTMLElement).shadowRoot;
      if (!shadow) continue;
      const found = visit(shadow);
      if (found) return found;
    }
    return null;
  };
  return visit(document);
}

function buttonFromEvent(event: Event) {
  return event.composedPath().find((node) => node instanceof HTMLButtonElement) as HTMLButtonElement | undefined;
}

export function QuorumApp({
  board,
  answered,
  onAnswer,
  turns,
  sending,
  onAsk,
}: {
  board: Board;
  answered: boolean;
  onAnswer: (text: string) => void;
  turns: ChatTurn[];
  sending: boolean;
  onAsk: (text: string) => void;
}) {
  liveBoard = board;
  liveTurns = turns;
  liveSending = sending;
  liveAsk = onAsk;
  const stage = useRef<HTMLDivElement>(null);
  const answeredRef = useRef(answered);
  const answerRef = useRef(onAnswer);
  const askRef = useRef(onAsk);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    answeredRef.current = answered;
    answerRef.current = onAnswer;
    askRef.current = onAsk;
    liveAsk = onAsk;
  }, [answered, onAnswer, onAsk]);

  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    let inst: (DCLogic & { renderVals?: () => Scope }) | null = null;

    function applyAnswered() {
      if (!inst) return;
      if (answeredRef.current) {
        inst.state = { ...inst.state, answered: true, done: true };
      } else if (inst.state.answered || inst.state.done) {
        const next = { ...inst.state };
        delete next.answered;
        delete next.done;
        inst.state = next;
      }
    }

    function show() {
      const name = pageName();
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
      inst.__render = () => {
        applyAnswered();
        renderInto(name, inst!, root!, false, onClick);
      };
      redraw.current = () => inst?.__render?.();
      inst.__render();
      document.title = `${page.title} · Quorum`;
      window.scrollTo(0, 0);
    }

    function askManager(text: string, input?: HTMLInputElement | null) {
      const value = text.trim();
      if (!value || liveSending) return;
      inst?.setState({ ov: "manager" });
      if (input) input.value = "";
      askRef.current(value);
    }

    function onDocClick(event: MouseEvent) {
      const button = buttonFromEvent(event);
      if (button) {
        const label = (button.textContent || "").replace(/\s+/g, " ").trim();
        if (button.getAttribute("aria-label") === "Send" && fieldById("m")) {
          event.preventDefault();
          askManager(fieldById("m")?.value ?? "", fieldById("m"));
          return;
        }
        if (label === "Ask" && fieldById("ask") && button.closest("form")?.querySelector("#ask")) {
          event.preventDefault();
          askManager(fieldById("ask")?.value ?? "", fieldById("ask"));
          return;
        }
        if (button.classList.contains("chip") && MANAGER_PROMPTS.includes(label)) {
          askManager(label);
        }
      }
      const link = event.composedPath().find((node) => node instanceof HTMLAnchorElement) as HTMLAnchorElement | undefined;
      const href = link?.getAttribute("href") || "";
      const match = href.match(/^([A-Za-z0-9_-]+)\.dc\.html(?:#(.*))?$/);
      if (!match || !design.C[match[1]]) return;
      event.preventDefault();
      const next = `#${match[1]}`;
      if (window.location.hash === next) show();
      else window.location.hash = match[1];
      if (match[2]) {
        window.setTimeout(() => document.getElementById(match[2])?.scrollIntoView(), 0);
      }
    }

    function onDocSubmit(event: Event) {
      const form = event.composedPath().find((node) => node instanceof HTMLFormElement) as HTMLFormElement | undefined;
      if (!form) return;
      const ask = form.querySelector("#ask");
      if (ask instanceof HTMLInputElement) {
        event.preventDefault();
        askManager(ask.value, ask);
        return;
      }
      const manager = fieldById("m");
      if (manager && (form.contains(manager) || event.composedPath().includes(manager))) {
        event.preventDefault();
        askManager(manager.value, manager);
      }
    }

    function onDocKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || event.shiftKey) return;
      const target = event.composedPath().find((node) => node instanceof HTMLInputElement) as HTMLInputElement | undefined;
      if (!target || (target.id !== "ask" && target.id !== "m")) return;
      event.preventDefault();
      askManager(target.value, target);
    }

    show();
    window.addEventListener("hashchange", show);
    document.addEventListener("click", onDocClick);
    document.addEventListener("submit", onDocSubmit);
    document.addEventListener("keydown", onDocKey);
    return () => {
      window.removeEventListener("hashchange", show);
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("submit", onDocSubmit);
      document.removeEventListener("keydown", onDocKey);
      document.getElementById("quorum-page")?.remove();
      document.body.style.background = "";
    };
  }, []);

  useEffect(() => {
    liveBoard = board;
    liveTurns = turns;
    liveSending = sending;
    redraw.current?.();
  }, [answered, board, turns, sending]);

  return <div ref={stage} />;
}
