import type { ProjectView, TaskStatus } from "./api";
import { eventDetail, formatWhen, kindLabel, lookupName } from "./format";

export type BoardTask = {
  id: string;
  title: string;
  person: string;
  agent: string;
  st: TaskStatus;
  note: string;
  /** An agent is running and working on this task right now. */
  live: boolean;
};

export type BoardAgent = {
  id: string;
  taskId: string | null;
  kind: string;
  owner: string;
  task: string;
  now: string;
  seen: string;
  online: boolean;
  status: TaskStatus;
};

export type BoardEvent = {
  id: string;
  taskId: string | null;
  time: string;
  text: string;
  color: string;
};

export type BoardQuestion = {
  id: string;
  text: string;
  options: string[];
  taskId: string;
  taskTitle: string;
  asker: string;
  askedOf: string;
};

export type Board = {
  projectName: string;
  client: string;
  clientRequest: string;
  tasks: BoardTask[];
  agents: BoardAgent[];
  events: BoardEvent[];
  question: BoardQuestion | null;
  done: number;
  total: number;
  progress: number;
  people: { name: string; agent: string }[];
};

const EVENT_COLOR: Record<ProjectView["recent_events"][number]["type"], string> = {
  client_request: "#8A8F94",
  task_created: "#8A8F94",
  task_assigned: "#8A8F94",
  status_changed: "#1E4954",
  agent_update: "#1E4954",
  question: "#C98A2B",
  answer: "#5E8A6B",
};

/** Header text for how many agents are running right now. */
export function onlineText(count: number) {
  if (count === 0) return "No agents online";
  return `${count} agent${count === 1 ? "" : "s"} online`;
}

export function boardFrom(view: ProjectView): Board {
  const personName = (id: string | null | undefined) =>
    lookupName(view.people, view.agents, id) ?? "Unassigned";
  const agentFor = (id: string | null | undefined) =>
    view.agents.find((agent) => agent.id === id);
  const tasks: BoardTask[] = view.tasks.map((task) => {
    const agent = agentFor(task.agent_id);
    const person = personName(task.assignee_id);
    return {
      id: task.id,
      title: task.title,
      person,
      agent: agent ? kindLabel(agent.kind) : "no agent",
      st: task.status,
      live: Boolean(agent?.online) && task.status === "in_progress",
      note:
        task.status === "needs_input"
          ? `Needs input from ${person}`
          : (agent?.now_doing ?? task.summary ?? ""),
    };
  });
  const open = view.open_questions[0] ?? null;
  const openTask = open ? view.tasks.find((task) => task.id === open.task_id) : undefined;
  const asker = open ? agentFor(open.agent_id) : undefined;
  const question: BoardQuestion | null = open
    ? {
        id: open.id,
        text: open.text,
        options: open.options,
        taskId: open.task_id,
        taskTitle: openTask?.title ?? "Current task",
        asker: asker ? kindLabel(asker.kind) : "Agent",
        askedOf: personName(openTask?.assignee_id),
      }
    : null;
  const agents: BoardAgent[] = view.agents.map((agent) => {
    const task = view.tasks.find((item) => item.id === agent.current_task_id);
    return {
      id: agent.id,
      taskId: agent.current_task_id ?? null,
      kind: kindLabel(agent.kind),
      owner: personName(agent.owner_id),
      task: task?.title ?? "No task",
      now: agent.now_doing ?? "Waiting for the next task",
      seen: agent.last_seen ? formatWhen(agent.last_seen) : "not seen",
      online: agent.online,
      status: task?.status ?? "up_next",
    };
  });
  const events: BoardEvent[] = view.recent_events.map((event) => {
    const who =
      lookupName(view.people, view.agents, event.actor_agent_id ?? event.actor_person_id) ??
      "Project";
    const detail = eventDetail(event.payload);
    return {
      id: String(event.id),
      taskId: event.task_id ?? null,
      time: formatWhen(event.created_at).split(", ").pop() ?? "",
      text: detail ? `${who}: ${detail}` : `${who}: ${event.type.replaceAll("_", " ")}`,
      color: EVENT_COLOR[event.type],
    };
  });
  const done = tasks.filter((task) => task.st === "done").length;
  return {
    projectName: view.project.name,
    client: view.project.client,
    clientRequest: view.project.client_request,
    tasks,
    agents,
    events,
    question,
    done,
    total: tasks.length,
    progress: tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100),
    people: view.people.map((person) => {
      const agent = view.agents.find((item) => item.owner_id === person.id);
      return { name: person.name, agent: agent ? kindLabel(agent.kind) : "no agent" };
    }),
  };
}
