import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT ?? 3001);

function now() {
  return new Date().toISOString();
}

function seed() {
  const clientRequest =
    "We want an email module: incoming tenant emails are sorted automatically, and replies are drafted from our knowledge base.";
  return {
    project: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Email module",
      client: "Hausverwaltung Lindenhof",
      client_request: clientRequest,
    },
    people: [
      { id: "00000000-0000-0000-0000-000000000011", name: "Lena" },
      { id: "00000000-0000-0000-0000-000000000012", name: "Tom" },
      { id: "00000000-0000-0000-0000-000000000013", name: "Sara" },
    ],
    agents: [
      {
        id: "00000000-0000-0000-0000-000000000021",
        kind: "grok_build",
        name: "Grok Build (Lena)",
        owner_id: "00000000-0000-0000-0000-000000000011",
        current_task_id: null,
        now_doing: null,
        last_seen: "2026-12-18T10:05:00.000Z",
        online: true,
      },
      {
        id: "00000000-0000-0000-0000-000000000022",
        kind: "claude_code",
        name: "Claude Code (Tom)",
        owner_id: "00000000-0000-0000-0000-000000000012",
        current_task_id: "00000000-0000-0000-0000-000000000032",
        now_doing: "Writing the sorting rules",
        last_seen: "2026-12-18T11:55:00.000Z",
        online: true,
      },
      {
        id: "00000000-0000-0000-0000-000000000023",
        kind: "opencode",
        name: "OpenCode (Sara)",
        owner_id: "00000000-0000-0000-0000-000000000013",
        current_task_id: "00000000-0000-0000-0000-000000000033",
        now_doing: "Waiting for Sara's answer",
        last_seen: "2026-12-18T11:58:00.000Z",
        online: true,
      },
    ],
    tasks: [
      {
        id: "00000000-0000-0000-0000-000000000031",
        title: "Connect the shared mailbox",
        assignee_id: "00000000-0000-0000-0000-000000000011",
        agent_id: "00000000-0000-0000-0000-000000000021",
        status: "done",
        summary: "The shared mailbox is connected and receiving tenant mail.",
        updated_at: "2026-12-18T10:05:00.000Z",
      },
      {
        id: "00000000-0000-0000-0000-000000000032",
        title: "Sort incoming tenant emails",
        assignee_id: "00000000-0000-0000-0000-000000000012",
        agent_id: "00000000-0000-0000-0000-000000000022",
        status: "in_progress",
        summary: null,
        updated_at: "2026-12-18T11:40:00.000Z",
      },
      {
        id: "00000000-0000-0000-0000-000000000033",
        title: "Reply drafts from the knowledge base",
        assignee_id: "00000000-0000-0000-0000-000000000013",
        agent_id: "00000000-0000-0000-0000-000000000023",
        status: "needs_input",
        summary: null,
        updated_at: "2026-12-18T11:50:00.000Z",
      },
      {
        id: "00000000-0000-0000-0000-000000000034",
        title: "Test with 50 real tenant emails",
        assignee_id: "00000000-0000-0000-0000-000000000011",
        agent_id: null,
        status: "up_next",
        summary: null,
        updated_at: "2026-12-18T09:20:00.000Z",
      },
    ],
    openQuestions: [
      {
        id: "00000000-0000-0000-0000-000000000041",
        task_id: "00000000-0000-0000-0000-000000000033",
        agent_id: "00000000-0000-0000-0000-000000000023",
        text: "Repair requests: write a reply draft, or only forward them to the caretaker?",
        options: ["Write a reply draft", "Only forward to the caretaker"],
        answer: null,
        answered_by: null,
        answered_at: null,
        created_at: "2026-12-18T11:50:00.000Z",
      },
    ],
    answered: [],
    events: [
      {
        id: 6,
        type: "question",
        task_id: "00000000-0000-0000-0000-000000000033",
        actor_person_id: null,
        actor_agent_id: "00000000-0000-0000-0000-000000000023",
        payload: {
          question_id: "00000000-0000-0000-0000-000000000041",
          text: "Repair requests: write a reply draft, or only forward them to the caretaker?",
        },
        created_at: "2026-12-18T11:50:00.000Z",
      },
      {
        id: 5,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000034",
        actor_person_id: "00000000-0000-0000-0000-000000000011",
        actor_agent_id: null,
        payload: { title: "Test with 50 real tenant emails" },
        created_at: "2026-12-18T09:20:00.000Z",
      },
      {
        id: 4,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000033",
        actor_person_id: "00000000-0000-0000-0000-000000000013",
        actor_agent_id: null,
        payload: { title: "Reply drafts from the knowledge base" },
        created_at: "2026-12-18T09:15:00.000Z",
      },
      {
        id: 3,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000032",
        actor_person_id: "00000000-0000-0000-0000-000000000012",
        actor_agent_id: null,
        payload: { title: "Sort incoming tenant emails" },
        created_at: "2026-12-18T09:10:00.000Z",
      },
      {
        id: 2,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000031",
        actor_person_id: "00000000-0000-0000-0000-000000000011",
        actor_agent_id: null,
        payload: { title: "Connect the shared mailbox" },
        created_at: "2026-12-18T09:05:00.000Z",
      },
      {
        id: 1,
        type: "client_request",
        task_id: null,
        actor_person_id: null,
        actor_agent_id: null,
        payload: { text: clientRequest },
        created_at: "2026-12-18T09:00:00.000Z",
      },
    ],
    nextEventId: 7,
  };
}

function seedCafe() {
  const clientRequest =
    "We want a weekend pre-order board: guests order cakes the day before, the kitchen sees them in the morning, and a pickup note is ready when they arrive.";
  return {
    project: {
      id: "00000000-0000-0000-0000-000000000002",
      name: "Weekend pre-orders",
      client: "Café Kiesel",
      client_request: clientRequest,
    },
    people: [
      { id: "00000000-0000-0000-0000-000000000011", name: "Lena" },
      { id: "00000000-0000-0000-0000-000000000012", name: "Tom" },
      { id: "00000000-0000-0000-0000-000000000013", name: "Sara" },
    ],
    agents: [
      {
        id: "00000000-0000-0000-0000-000000000021",
        kind: "grok_build",
        name: "Grok Build (Lena)",
        owner_id: "00000000-0000-0000-0000-000000000011",
        current_task_id: null,
        now_doing: null,
        last_seen: "2026-12-18T13:10:00.000Z",
        online: true,
      },
      {
        id: "00000000-0000-0000-0000-000000000022",
        kind: "claude_code",
        name: "Claude Code (Tom)",
        owner_id: "00000000-0000-0000-0000-000000000012",
        current_task_id: "00000000-0000-0000-0000-000000000052",
        now_doing: "Checking 12 cake orders against the oven plan",
        last_seen: "2026-12-18T13:40:00.000Z",
        online: true,
      },
      {
        id: "00000000-0000-0000-0000-000000000023",
        kind: "opencode",
        name: "OpenCode (Sara)",
        owner_id: "00000000-0000-0000-0000-000000000013",
        current_task_id: "00000000-0000-0000-0000-000000000053",
        now_doing: "Waiting for Sara's answer",
        last_seen: "2026-12-18T13:48:00.000Z",
        online: true,
      },
    ],
    tasks: [
      {
        id: "00000000-0000-0000-0000-000000000051",
        title: "List the weekend cakes",
        assignee_id: "00000000-0000-0000-0000-000000000011",
        agent_id: "00000000-0000-0000-0000-000000000021",
        status: "done",
        summary: "Saturday's cakes are on the board, with prices and how many the oven can take.",
        updated_at: "2026-12-18T13:10:00.000Z",
      },
      {
        id: "00000000-0000-0000-0000-000000000052",
        title: "Take Saturday pre-orders",
        assignee_id: "00000000-0000-0000-0000-000000000012",
        agent_id: "00000000-0000-0000-0000-000000000022",
        status: "in_progress",
        summary: null,
        updated_at: "2026-12-18T13:40:00.000Z",
      },
      {
        id: "00000000-0000-0000-0000-000000000053",
        title: "Write the pickup notes",
        assignee_id: "00000000-0000-0000-0000-000000000013",
        agent_id: "00000000-0000-0000-0000-000000000023",
        status: "needs_input",
        summary: null,
        updated_at: "2026-12-18T13:48:00.000Z",
      },
      {
        id: "00000000-0000-0000-0000-000000000054",
        title: "Run Saturday with the real orders",
        assignee_id: "00000000-0000-0000-0000-000000000011",
        agent_id: null,
        status: "up_next",
        summary: null,
        updated_at: "2026-12-18T12:30:00.000Z",
      },
    ],
    openQuestions: [
      {
        id: "00000000-0000-0000-0000-000000000061",
        task_id: "00000000-0000-0000-0000-000000000053",
        agent_id: "00000000-0000-0000-0000-000000000023",
        text: "Gluten-free cakes: write a pickup note, or only flag them for the kitchen?",
        options: ["Write a pickup note", "Only flag them for the kitchen"],
        answer: null,
        answered_by: null,
        answered_at: null,
        created_at: "2026-12-18T13:48:00.000Z",
      },
    ],
    answered: [],
    events: [
      {
        id: 6,
        type: "question",
        task_id: "00000000-0000-0000-0000-000000000053",
        actor_person_id: null,
        actor_agent_id: "00000000-0000-0000-0000-000000000023",
        payload: {
          question_id: "00000000-0000-0000-0000-000000000061",
          text: "Gluten-free cakes: write a pickup note, or only flag them for the kitchen?",
        },
        created_at: "2026-12-18T13:48:00.000Z",
      },
      {
        id: 5,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000054",
        actor_person_id: "00000000-0000-0000-0000-000000000011",
        actor_agent_id: null,
        payload: { title: "Run Saturday with the real orders" },
        created_at: "2026-12-18T12:30:00.000Z",
      },
      {
        id: 4,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000053",
        actor_person_id: "00000000-0000-0000-0000-000000000013",
        actor_agent_id: null,
        payload: { title: "Write the pickup notes" },
        created_at: "2026-12-18T12:20:00.000Z",
      },
      {
        id: 3,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000052",
        actor_person_id: "00000000-0000-0000-0000-000000000012",
        actor_agent_id: null,
        payload: { title: "Take Saturday pre-orders" },
        created_at: "2026-12-18T12:15:00.000Z",
      },
      {
        id: 2,
        type: "task_created",
        task_id: "00000000-0000-0000-0000-000000000051",
        actor_person_id: "00000000-0000-0000-0000-000000000011",
        actor_agent_id: null,
        payload: { title: "List the weekend cakes" },
        created_at: "2026-12-18T12:05:00.000Z",
      },
      {
        id: 1,
        type: "client_request",
        task_id: null,
        actor_person_id: null,
        actor_agent_id: null,
        payload: { text: clientRequest },
        created_at: "2026-12-18T12:00:00.000Z",
      },
    ],
    nextEventId: 7,
    followUp: null,
  };
}

const LINDENHOF = "00000000-0000-0000-0000-000000000001";
const rooms = new Map([
  [LINDENHOF, seed()],
  ["00000000-0000-0000-0000-000000000002", seedCafe()],
]);
const clients = new Set();
const presence = new Map();

function roomOf(projectId) {
  return rooms.get(projectId) ?? rooms.get(LINDENHOF);
}

function summaries() {
  return [...rooms.values()].map((item) => ({
    id: item.project.id,
    name: item.project.name,
    client: item.project.client,
    needsInput: item.openQuestions.length,
  }));
}

function presenceList(projectId) {
  const map = presence.get(projectId);
  if (!map) return [];
  return [...map.entries()].filter(([, count]) => count > 0).map(([id]) => id);
}

function leave(socket) {
  if (!socket.projectId || !socket.personId) return;
  const map = presence.get(socket.projectId);
  if (!map) return;
  const left = (map.get(socket.personId) ?? 1) - 1;
  if (left <= 0) map.delete(socket.personId);
  else map.set(socket.personId, left);
}

function enter(socket) {
  if (!socket.projectId || !socket.personId) return;
  if (!presence.has(socket.projectId)) presence.set(socket.projectId, new Map());
  const map = presence.get(socket.projectId);
  map.set(socket.personId, (map.get(socket.personId) ?? 0) + 1);
}

function addEvent(room, type, payload, refs = {}) {
  room.events.unshift({
    id: room.nextEventId,
    type,
    task_id: refs.task_id ?? null,
    actor_person_id: refs.actor_person_id ?? null,
    actor_agent_id: refs.actor_agent_id ?? null,
    payload,
    created_at: now(),
  });
  room.nextEventId += 1;
  room.events = room.events.slice(0, 20);
}

function snapshot(room) {
  return {
    type: "state",
    view: {
      project: room.project,
      people: room.people,
      agents: room.agents,
      tasks: room.tasks,
      open_questions: room.openQuestions,
      recent_events: room.events,
    },
    answered: room.answered,
    presence: presenceList(room.project.id),
    projects: summaries(),
  };
}

function broadcast(projectId) {
  const room = roomOf(projectId);
  const payload = JSON.stringify(snapshot(room));
  for (const client of clients) {
    if (client.readyState === 1) client.send(payload);
  }
}

function setPerson(socket, personId) {
  leave(socket);
  socket.personId = personId || null;
  enter(socket);
}

function moveTo(socket, projectId) {
  const next = rooms.has(projectId) ? projectId : LINDENHOF;
  if (socket.projectId === next) return;
  const previous = socket.projectId;
  leave(socket);
  socket.projectId = next;
  enter(socket);
  if (previous) broadcast(previous);
  broadcast(next);
}

function touchAgent(agent, text) {
  agent.now_doing = text;
  agent.online = true;
  agent.last_seen = now();
}

function progressLines(task, answer) {
  const handoff = /forward|flag/.test(answer.toLowerCase());
  if (task.title.toLowerCase().includes("pickup")) {
    return handoff
      ? ["Flagging gluten-free orders for the kitchen", "Marking those tickets on the Saturday board"]
      : ["Writing the pickup notes from the menu", "Saving a note for each cake order"];
  }
  if (task.title.toLowerCase().includes("reply") || task.title.toLowerCase().includes("draft")) {
    return handoff
      ? ["Forwarding repair requests to the caretaker", "Updating the mailbox rules for the caretaker"]
      : ["Writing reply drafts from the knowledge base", "Saving the draft templates"];
  }
  return handoff
    ? [`Handing off “${task.title}”`, `Noting the handoff on “${task.title}”`]
    : [`Continuing “${task.title}”`, `Saving the work on “${task.title}”`];
}

function continueAgent(room, question, answer) {
  const task = room.tasks.find((item) => item.id === question.task_id);
  const agent = room.agents.find((item) => item.id === question.agent_id);
  if (!task) return;
  const [first, later] = progressLines(task, answer);
  task.status = "in_progress";
  task.updated_at = now();
  addEvent(room, "status_changed", { status: "in_progress", title: task.title }, {
    task_id: task.id,
    actor_agent_id: agent?.id ?? null,
  });
  if (agent) {
    agent.current_task_id = task.id;
    touchAgent(agent, first);
    addEvent(room, "agent_update", { text: first }, { task_id: task.id, actor_agent_id: agent.id });
  }
  broadcast(room.project.id);
  if (room.followUp) clearTimeout(room.followUp);
  room.followUp = setTimeout(() => {
    if (!agent || !rooms.get(room.project.id) || rooms.get(room.project.id) !== room) return;
    touchAgent(agent, later);
    addEvent(room, "agent_update", { text: later }, { task_id: task.id, actor_agent_id: agent.id });
    broadcast(room.project.id);
    room.followUp = null;
  }, 1600);
}

function resetRoom(projectId) {
  const current = rooms.get(projectId);
  if (!current) return;
  if (current.followUp) clearTimeout(current.followUp);
  const fresh = projectId === LINDENHOF ? seed() : seedCafe();
  fresh.followUp = null;
  rooms.set(projectId, fresh);
}

function createTask(room, body) {
  const title = String(body.title ?? "").trim();
  if (!title) return;
  const task = {
    id: randomUUID(),
    title,
    assignee_id: body.assigneeId || null,
    agent_id: body.agentId || null,
    status: "up_next",
    summary: null,
    updated_at: now(),
  };
  room.tasks.push(task);
  addEvent(room, "task_created", { title }, { task_id: task.id, actor_person_id: body.actorId || task.assignee_id });
  if (task.assignee_id || task.agent_id) {
    addEvent(
      room,
      "task_assigned",
      { title, assignee_id: task.assignee_id, agent_id: task.agent_id },
      { task_id: task.id, actor_person_id: body.actorId || task.assignee_id, actor_agent_id: task.agent_id },
    );
  }
}

function updateTask(room, body) {
  const task = room.tasks.find((item) => item.id === body.taskId);
  if (!task) return;
  if ("assigneeId" in body) task.assignee_id = body.assigneeId || null;
  if ("agentId" in body) task.agent_id = body.agentId || null;
  if (body.status) {
    task.status = body.status;
    addEvent(room, "status_changed", { status: body.status, title: task.title }, {
      task_id: task.id,
      actor_person_id: body.actorId || task.assignee_id,
    });
  }
  task.updated_at = now();
  if (task.status === "in_progress" && task.agent_id) {
    const agent = room.agents.find((item) => item.id === task.agent_id);
    if (agent) {
      agent.current_task_id = task.id;
      if (!agent.now_doing) touchAgent(agent, `Working on ${task.title}`);
    }
  }
}

function answerQuestion(room, body) {
  const answer = String(body.answer ?? "").trim();
  const index = room.openQuestions.findIndex((item) => item.id === body.questionId);
  if (index < 0 || !answer) return;
  const question = room.openQuestions[index];
  const saved = {
    ...question,
    answer,
    answered_by: body.answeredBy || null,
    answered_at: now(),
  };
  room.openQuestions.splice(index, 1);
  room.answered.unshift(saved);
  addEvent(room, "answer", { text: answer }, {
    task_id: saved.task_id,
    actor_person_id: saved.answered_by,
  });
  continueAgent(room, saved, answer);
}

function onMessage(socket, raw) {
  let message;
  try {
    message = JSON.parse(raw.toString());
  } catch {
    return;
  }
  const room = roomOf(socket.projectId);
  if (message.type === "join") {
    setPerson(socket, message.personId || null);
    broadcast(socket.projectId);
    return;
  }
  if (message.type === "open") {
    moveTo(socket, message.projectId);
    return;
  }
  if (message.type === "reset") {
    resetRoom(socket.projectId);
    broadcast(socket.projectId);
    return;
  }
  if (message.type === "create_task") createTask(room, message);
  else if (message.type === "update_task") updateTask(room, message);
  else if (message.type === "answer") answerQuestion(room, message);
  else if (message.type === "agent_update") {
    const agent = room.agents.find((item) => item.id === message.agentId);
    if (!agent || !message.text) return;
    touchAgent(agent, String(message.text));
    addEvent(room, "agent_update", { text: agent.now_doing }, {
      task_id: agent.current_task_id,
      actor_agent_id: agent.id,
    });
  } else return;
  if (message.type !== "answer") broadcast(socket.projectId);
}

const server = createServer((request, response) => {
  response.writeHead(200, { "content-type": "text/plain" });
  response.end("Beyond the Terminal room");
});

const sockets = new WebSocketServer({ server });

sockets.on("connection", (socket) => {
  clients.add(socket);
  socket.projectId = LINDENHOF;
  socket.personId = null;
  socket.send(JSON.stringify(snapshot(roomOf(LINDENHOF))));
  socket.on("message", (raw) => onMessage(socket, raw));
  socket.on("close", () => {
    const projectId = socket.projectId;
    setPerson(socket, null);
    clients.delete(socket);
    broadcast(projectId);
  });
});

server.listen(PORT, () => {
  console.log(`Live room on ws://localhost:${PORT}`);
});
