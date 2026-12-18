import type { ProjectView, TaskStatus } from "./api";

const STATUS_LABEL: Record<TaskStatus, string> = {
  up_next: "Up next",
  in_progress: "In progress",
  needs_input: "Needs input",
  done: "Done",
};

const EVENT_LABEL: Record<ProjectView["recent_events"][number]["type"], string> = {
  client_request: "Client request",
  task_created: "Task created",
  task_assigned: "Task assigned",
  status_changed: "Status changed",
  agent_update: "Agent update",
  question: "Question",
  answer: "Answer",
};

const KIND_LABEL: Record<ProjectView["agents"][number]["kind"], string> = {
  claude_code: "Claude Code",
  opencode: "OpenCode",
  grok_build: "Grok Build",
  mock: "Mock",
};

export const STATUS_ORDER: TaskStatus[] = [
  "up_next",
  "in_progress",
  "needs_input",
  "done",
];

export function statusLabel(status: TaskStatus): string {
  return STATUS_LABEL[status];
}

export function eventLabel(type: ProjectView["recent_events"][number]["type"]): string {
  return EVENT_LABEL[type];
}

export function kindLabel(kind: ProjectView["agents"][number]["kind"]): string {
  return KIND_LABEL[kind];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}, ${hour}:${minute}`;
}

export function eventDetail(payload: { [key: string]: unknown } | undefined): string {
  if (!payload) return "";
  if (typeof payload.step === "string") {
    const detail = typeof payload.detail === "string" && payload.detail ? ` — ${payload.detail}` : "";
    return `${payload.step}${detail}`;
  }
  if (typeof payload.text === "string") return payload.text;
  if (typeof payload.title === "string") return payload.title;
  if (typeof payload.answer === "string") return payload.answer;
  const parts = Object.entries(payload)
    .filter(([key]) => key !== "plan_step")
    .map(([key, value]) => (Array.isArray(value) ? value.join(", ") : `${key}: ${String(value)}`));
  return parts.join(" · ");
}

export function lookupName(
  people: ProjectView["people"],
  agents: ProjectView["agents"],
  id: string | null | undefined,
): string | null {
  if (!id) return null;
  return (
    people.find((person) => person.id === id)?.name ??
    agents.find((agent) => agent.id === id)?.name ??
    null
  );
}
