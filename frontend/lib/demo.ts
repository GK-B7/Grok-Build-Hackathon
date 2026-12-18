import type { ProjectView } from "./api";

/** Mirrors backend/app/fixtures.py so the screen can render when the API is down. */
const CLIENT_REQUEST =
  "We want an email module: incoming tenant emails are sorted automatically, and replies are drafted from our knowledge base.";

export function demoProjectView(): ProjectView {
  return {
    project: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Email module",
      client: "Hausverwaltung Lindenhof",
      client_request: CLIENT_REQUEST,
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
    open_questions: [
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
    recent_events: [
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
        payload: { text: CLIENT_REQUEST },
        created_at: "2026-12-18T09:00:00.000Z",
      },
    ],
  };
}

const CAFE_REQUEST =
  "We want a weekend pre-order board: guests order cakes the day before, the kitchen sees them in the morning, and a pickup note is ready when they arrive.";

/** A second client, so the same team can be in two projects at once. */
export function cafeProjectView(): ProjectView {
  return {
    project: {
      id: "00000000-0000-0000-0000-000000000002",
      name: "Weekend pre-orders",
      client: "Café Kiesel",
      client_request: CAFE_REQUEST,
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
    open_questions: [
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
    recent_events: [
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
        payload: { text: CAFE_REQUEST },
        created_at: "2026-12-18T12:00:00.000Z",
      },
    ],
  };
}

export function projectCatalog(primary: ProjectView): ProjectView[] {
  const cafe = cafeProjectView();
  if (primary.project.id === cafe.project.id) return [demoProjectView(), cafe];
  return [primary, cafe];
}
