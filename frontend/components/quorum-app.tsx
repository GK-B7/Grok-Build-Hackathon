"use client";

import { useEffect, useRef } from "react";
import data from "@/lib/quorum-data.json";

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

function renderInto(name: string, inst: DCLogic & { renderVals?: () => Scope }, root: HTMLElement | ShadowRoot, withCss: boolean, onClick: (event: Event, el: Host) => void) {
  let vals: Scope = {};
  try {
    vals = inst.renderVals ? inst.renderVals() : {};
  } catch (error) {
    console.error(name, error);
  }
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
}

function pageName() {
  const name = window.location.hash.slice(1).split("#")[0];
  return design.C[name] ? name : "Main";
}

function answerFromClick(event: Event) {
  const target = event.target as HTMLElement | null;
  const button = target?.closest("button");
  if (!button) return "";
  const label = (button.textContent || "").replace(/\s+/g, " ").trim();
  if (label === "Write a reply draft" || label === "Just forward to the caretaker" || label === "Just forward") return label;
  if (label === "Send") {
    const input = document.getElementById("own") as HTMLInputElement | null;
    return input?.value.trim() || "";
  }
  return "";
}

export function QuorumApp({ answered, onAnswer }: { answered: boolean; onAnswer: (text: string) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const answeredRef = useRef(answered);
  const answerRef = useRef(onAnswer);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    answeredRef.current = answered;
    answerRef.current = onAnswer;
  }, [answered, onAnswer]);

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

    function onDocClick(event: MouseEvent) {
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

    show();
    window.addEventListener("hashchange", show);
    document.addEventListener("click", onDocClick);
    return () => {
      window.removeEventListener("hashchange", show);
      document.removeEventListener("click", onDocClick);
      document.getElementById("quorum-page")?.remove();
      document.body.style.background = "";
    };
  }, []);

  useEffect(() => {
    redraw.current?.();
  }, [answered]);

  return <div ref={stage} />;
}
