import { TEAM, destinationFor } from "@/lib/quorum-routes";

export type PingMember = {
  name: string;
  agent: string;
  doing: string;
  status: string;
  color: string;
  initial: string;
  needsInput: boolean;
  waitingFor: string;
};

export type QuoTurn = {
  asked: string;
  intro: string;
  action: boolean;
};

type FixState = {
  answered: boolean;
  ping: PingMember | null;
  quo: QuoTurn | null;
  urgency: string;
};

type Bound = HTMLElement & { __quorumFix?: Record<string, number> };

const CURRENT_USER = "Sara";

export function memberFromName(name: string, answered: boolean): PingMember {
  const person = TEAM.find((item) => item.name === name) || TEAM[1];
  const needsInput = person.slug === "sara" && !answered;
  return {
    name: person.name,
    agent: person.agent,
    doing: person.slug === "sara" && answered ? "Continuing with your answer" : person.doing,
    status: needsInput ? "Needs input" : person.slug === "sara" ? "In progress" : person.status,
    color: person.color,
    initial: person.name[0],
    needsInput,
    waitingFor: "2 minutes",
  };
}

export function answerFor(question: string, answered: boolean): QuoTurn {
  const q = question.trim().toLowerCase();
  if (!q) {
    return { asked: "Who is working on what?", intro: "Three people are online, two agents are working right now:", action: false };
  }
  if (q.includes("stuck")) {
    return {
      asked: question,
      intro: answered
        ? "Nothing is waiting on a person right now. The reply drafts are moving again."
        : "One spot needs a human right now: reply drafts are waiting for Sara.",
      action: !answered,
    };
  }
  if (q.includes("working") || q.includes("who is")) {
    return {
      asked: question,
      intro: answered
        ? "Three people are online. Tom is sorting, Sara is continuing with your answer, and Lena is free."
        : "Three people are online, two agents are working right now:",
      action: false,
    };
  }
  if (q.includes("tom") || q.includes("agent")) {
    return { asked: question, intro: "Tom has one agent running: Claude Code, writing the sorting rules.", action: false };
  }
  if (q.includes("lindenhof") || q.includes("status")) {
    return {
      asked: question,
      intro: answered
        ? "Email module for Lindenhof: 1 of 4 tasks done. Sorting is running, and the reply drafts are moving again."
        : "Email module for Lindenhof Property Management: 1 of 4 tasks done. The inbox is connected and sorting is running, while the reply drafts wait for a decision from Sara.",
      action: false,
    };
  }
  return {
    asked: question,
    intro: "I don't know that yet – try 'Where are we stuck?'",
    action: false,
  };
}

function walk(root: ParentNode, visit: (el: Element) => void) {
  root.querySelectorAll("*").forEach((el) => {
    visit(el);
    if (el.shadowRoot) walk(el.shadowRoot, visit);
  });
}

function bound(el: Element, key: string) {
  const node = el as Bound;
  node.__quorumFix = node.__quorumFix || {};
  if (node.__quorumFix[key]) return true;
  node.__quorumFix[key] = 1;
  return false;
}

function textOf(el: Element) {
  return (el.textContent || "").replace(/\s+/g, " ").trim();
}

function setText(el: Element | null, value: string) {
  if (el && el.textContent !== value) el.textContent = value;
}

export function rewriteLinks(root: ParentNode) {
  walk(root, (el) => {
    if (!(el instanceof HTMLAnchorElement)) return;
    const href = el.getAttribute("href") || "";
    if (!href || href.startsWith("http") || href.startsWith("mailto:")) return;
    const section = el.closest("section");
    const next = destinationFor(href, textOf(el), section?.getAttribute("aria-label") || "");
    if (next && next !== href) el.setAttribute("href", next);
  });
}

function pingCopy(member: PingMember) {
  const message = member.needsInput
    ? `Hi ${member.name}, ${member.agent} has been waiting for you for ${member.waitingFor}. Question: answer repair requests with a draft or forward them to the caretaker? Tip: in the knowledge base, repairs have always gone to the caretaker so far.`
    : `Hi ${member.name}, quick check-in on ${member.doing}.`;
  return {
    previewTitle: `${CURRENT_USER}: ${member.agent} needs you`,
    previewBody: member.needsInput ? "Repair requests: draft or forward? One click is enough." : `${member.doing}. One click is enough.`,
    previewLabel: `How ${member.name} sees the notification`,
    previewNote: `Preview: how ${member.name} will see it`,
    title: `Ping ${member.name}`,
    role: `Online · ${member.doing} with ${member.agent}`,
    message,
    sent: `Hi ${member.name}, ${member.needsInput ? `${member.agent} has been waiting for you for ${member.waitingFor}` : `quick check-in on ${member.doing}`} …`,
    placeholder: `Your own message to ${member.name} …`,
  };
}

function applyPing(root: ParentNode, state: FixState) {
  if (!state.ping) return;
  const copy = pingCopy(state.ping);
  walk(root, (el) => {
    if (el.getAttribute("aria-label")?.startsWith("How ") && el.getAttribute("aria-label")?.includes("sees the notification")) {
      el.setAttribute("aria-label", copy.previewLabel);
    }
    if (el.id === "h-p") setText(el, copy.title);
    if (el.tagName === "P" && textOf(el).startsWith("Preview:")) setText(el, copy.previewNote);
    if (el.tagName === "P" && /needs you$/.test(textOf(el))) setText(el, copy.previewTitle);
    if (el.tagName === "P" && textOf(el).includes("One click is enough")) setText(el, copy.previewBody);
    if (el.tagName === "P" && (textOf(el) === "Sara" || textOf(el) === "Tom" || textOf(el) === "Lena") && el.nextElementSibling) {
      setText(el, state.ping!.name);
    }
    if (el.tagName === "P" && textOf(el).startsWith("Online ·")) setText(el, copy.role);
    if (el instanceof HTMLTextAreaElement && el.id === "msg" && el.value !== copy.message && !el.dataset.edited) {
      el.value = copy.message;
    }
    if (el instanceof HTMLElement && el.childElementCount === 0 && /^[STL]$/.test(textOf(el)) && el.parentElement?.textContent?.includes("Online")) {
      setText(el, state.ping!.initial);
      el.style.background = state.ping!.color;
    }
    if (el.tagName === "DIV" && textOf(el).startsWith("Hi ") && textOf(el).includes("…")) setText(el, copy.sent);
    if (el instanceof HTMLInputElement && el.id === "f") el.placeholder = copy.placeholder;
  });
}

function applyQuo(root: ParentNode, state: FixState) {
  if (!state.quo) return;
  const turn = state.quo;
  let askedSet = false;
  walk(root, (el) => {
    if (!askedSet && el.tagName === "DIV" && el.getAttribute("style")?.includes("align-self: flex-end") && el.getAttribute("style")?.includes("background: #1A1C21")) {
      setText(el, turn.asked);
      askedSet = true;
    }
    if (el.tagName === "P" && el.getAttribute("style")?.includes("line-height: 1.45") && el.parentElement?.getAttribute("style")?.includes("box-shadow")) {
      setText(el, turn.intro);
    }
    if (el instanceof HTMLButtonElement && textOf(el) === "Ping Sara") {
      el.style.display = turn.action ? "" : "none";
    }
    if (el instanceof HTMLAnchorElement && el.getAttribute("href") && el.parentElement?.querySelector("p") && turn.asked !== "Who is working on what?") {
      el.style.display = "none";
    }
  });
}

function applyAnswered(root: ParentNode, answered: boolean) {
  const openForSara = answered ? 0 : 1;
  const openTotal = answered ? 1 : 2;
  walk(root, (el) => {
    if (el.id === "h-hi") {
      const sub = el.querySelector("span");
      setText(sub, openForSara === 0 ? "Nothing is waiting for you." : "A question is waiting for you.");
    }
    if (el.id === "h-now") {
      const label = Array.from(el.childNodes).find((node) => node.nodeType === Node.TEXT_NODE && (node.nodeValue || "").trim());
      if (label) label.nodeValue = answered ? "Answered" : "Needs you now";
      else if (textOf(el).includes("Needs you now") || textOf(el).includes("Answered")) {
        const dot = el.querySelector("span");
        el.replaceChildren(dot || document.createElement("span"), document.createTextNode(answered ? "Answered" : "Needs you now"));
      }
    }
    if (el.tagName === "SPAN" && /questions open$/.test(textOf(el))) {
      setText(el, `5 active · ${openTotal} question${openTotal === 1 ? "" : "s"} open`);
    }
    if (el.tagName === "SPAN" && (textOf(el) === "waiting for you" || textOf(el) === "working")) {
      const card = el.parentElement?.parentElement?.parentElement;
      if (card?.textContent?.includes("Sara") && card.textContent.includes("Reply drafts")) {
        setText(el, answered ? "working" : "waiting for you");
      }
    }
  });
}

function applyA11y(root: ParentNode, state: FixState) {
  walk(root, (el) => {
    if (el instanceof HTMLButtonElement) {
      if (!el.getAttribute("type")) el.setAttribute("type", "button");
      const label = el.getAttribute("aria-label") || "";
      if (["Tom", "Sara", "Lena"].includes(label)) el.setAttribute("aria-label", `Ping ${label}`);
      if (el.classList.contains("quo-btn")) el.setAttribute("aria-label", "Ask Quo, your project manager");
      if (textOf(el).includes("Open the project on your phone")) el.setAttribute("aria-label", "Open QR quick access");
    }
    if (el instanceof HTMLElement && el.tagName === "SUMMARY" && el.classList.contains("nav")) {
      const details = el.parentElement;
      const name = textOf(el).replace(/\d+$/, "").trim();
      const id = name.toLowerCase().includes("team") ? "team-submenu" : "projects-submenu";
      el.setAttribute("aria-expanded", details instanceof HTMLDetailsElement && details.open ? "true" : "false");
      el.setAttribute("aria-controls", id);
      const panel = details?.querySelector(":scope > div");
      if (panel) panel.id = id;
      if (!bound(el, "expand")) {
        el.addEventListener("click", () => {
          window.setTimeout(() => {
            el.setAttribute("aria-expanded", details instanceof HTMLDetailsElement && details.open ? "true" : "false");
          }, 0);
        });
      }
    }
    if (el.getAttribute("aria-label") === "Urgency" && el instanceof HTMLElement) {
      el.setAttribute("role", "radiogroup");
      Array.from(el.querySelectorAll("button")).forEach((button) => {
        button.setAttribute("type", "button");
        button.setAttribute("role", "radio");
        const on = textOf(button) === state.urgency;
        button.setAttribute("aria-checked", on ? "true" : "false");
        button.style.background = on ? "#fff" : "transparent";
        button.style.fontWeight = on ? "600" : "400";
        if (!bound(button, "urgency")) {
          button.addEventListener("click", () => {
            state.urgency = textOf(button);
            applyA11y(root, state);
          });
        }
      });
    }
  });
}

function applyQr(root: ParentNode) {
  walk(root, (el) => {
    if (el instanceof HTMLElement && el.getAttribute("aria-label") === "QR quick access") {
      el.style.height = "auto";
      el.style.maxHeight = "calc(100dvh - 32px)";
      el.style.overflow = "auto";
      const host = el.firstElementChild;
      if (host instanceof HTMLElement) host.style.height = "auto";
    }
    if (el instanceof HTMLElement && el.style.width === "560px") {
      el.style.height = "auto";
      el.style.minHeight = "0";
      el.style.maxHeight = "calc(100dvh - 32px)";
      el.style.overflow = "auto";
      el.style.padding = "24px";
      el.style.gap = "16px";
    }
    if (el instanceof HTMLElement && el.style.width === "280px" && el.style.height === "280px") {
      el.style.width = "min(200px, 40vh)";
      el.style.height = "min(200px, 40vh)";
    }
    if (el instanceof HTMLButtonElement && textOf(el) === "Copy link" && !bound(el, "copy")) {
      el.addEventListener("click", () => {
        const done = () => {
          el.textContent = "Copied";
          window.setTimeout(() => {
            el.textContent = "Copy link";
          }, 1600);
        };
        const write = navigator.clipboard?.writeText("https://quorum.example/p/lindenhof");
        if (write) void write.then(done).catch(done);
        else done();
      });
    }
  });
}

function applyForms(root: ParentNode, handlers: { openQuo: (question: string) => void; askQuo: (question: string) => void }) {
  walk(root, (el) => {
    if (el instanceof HTMLFormElement && el.querySelector("#ask")) {
      const button = el.querySelector("button");
      if (button) button.setAttribute("type", "submit");
      if (!bound(el, "ask")) {
        el.addEventListener("submit", (event) => {
          event.preventDefault();
          const input = el.querySelector("#ask") as HTMLInputElement | null;
          const question = input?.value.trim() || "";
          if (!question) return;
          handlers.openQuo(question);
          if (input) input.value = "";
        });
      }
    }
    if (el instanceof HTMLFormElement && el.querySelector("#m")) {
      const send = el.querySelector("button");
      if (send) send.setAttribute("type", "submit");
      if (!bound(el, "manager")) {
        el.addEventListener("submit", (event) => {
          event.preventDefault();
          const input = el.querySelector("#m") as HTMLInputElement | null;
          const question = input?.value.trim() || "";
          if (!question) return;
          handlers.askQuo(question);
          if (input) input.value = "";
        });
        el.addEventListener("click", (event) => event.stopPropagation());
      }
    }
    if (el instanceof HTMLElement && el.getAttribute("role") === "dialog" && !bound(el, "dialog")) {
      el.setAttribute("tabindex", "-1");
      el.addEventListener("click", (event) => event.stopPropagation());
      el.addEventListener("mousedown", (event) => event.stopPropagation());
    }
  });
}

export function applyFixes(
  root: ParentNode,
  state: FixState,
  handlers: { openQuo: (question: string) => void; askQuo: (question: string) => void },
) {
  rewriteLinks(root);
  applyAnswered(root, state.answered);
  applyPing(root, state);
  applyQuo(root, state);
  applyA11y(root, state);
  applyQr(root);
  applyForms(root, handlers);
}

export function focusDialog(root: ParentNode) {
  const found: { dialog: HTMLElement | null } = { dialog: null };
  walk(root, (el) => {
    if (!found.dialog && el instanceof HTMLElement && el.getAttribute("role") === "dialog") found.dialog = el;
  });
  const dialog = found.dialog;
  if (!dialog) return null;
  const scope: ParentNode = dialog.shadowRoot || dialog;
  const focusable = scope.querySelector("button, input, textarea, [href]");
  if (focusable instanceof HTMLElement) focusable.focus();
  else dialog.focus();
  return dialog;
}

export function closeOpenDialog(root: ParentNode) {
  const found: { closer: HTMLButtonElement | null } = { closer: null };
  walk(root, (el) => {
    if (found.closer) return;
    if (el instanceof HTMLButtonElement && (el.getAttribute("aria-label") === "Close" || el.getAttribute("aria-label") === "Close window" || textOf(el) === "Cancel")) {
      found.closer = el;
    }
  });
  found.closer?.click();
}
