import type { components } from "./api-types";

export type ProjectView = components["schemas"]["ProjectView"];
export type Task = components["schemas"]["Task"];
export type Question = components["schemas"]["Question"];
export type TaskStatus = components["schemas"]["TaskStatus"];
export type CreateTask = components["schemas"]["CreateTask"];
export type UpdateTask = components["schemas"]["UpdateTask"];
export type AnswerQuestion = components["schemas"]["AnswerQuestion"];

const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// On the server (e.g. inside Docker) the API can live at a different address
// than the one the browser uses. API_INTERNAL_URL is read at runtime.
export const API_URL =
  typeof window === "undefined"
    ? (process.env.API_INTERNAL_URL ?? PUBLIC_API_URL)
    : PUBLIC_API_URL;

export const PROJECT_ID = "00000000-0000-0000-0000-000000000001";

async function readJson<T>(response: Response, label: string): Promise<T> {
  if (!response.ok) {
    throw new Error(`${label} failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export async function getProjectView(id: string): Promise<ProjectView> {
  const response = await fetch(`${API_URL}/projects/${id}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(2500),
  });
  return readJson<ProjectView>(response, `GET /projects/${id}`);
}

export async function createTask(projectId: string, body: CreateTask): Promise<Task> {
  const response = await fetch(`${API_URL}/projects/${projectId}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<Task>(response, "POST /tasks");
}

export async function updateTask(taskId: string, body: UpdateTask): Promise<Task> {
  const response = await fetch(`${API_URL}/tasks/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<Task>(response, "PATCH /tasks");
}

export async function answerQuestion(
  questionId: string,
  body: AnswerQuestion,
): Promise<Question> {
  const response = await fetch(`${API_URL}/questions/${questionId}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<Question>(response, "POST /answer");
}

export async function postChat(message: string): Promise<string> {
  const response = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!response.ok) {
    let detail = `POST /chat failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string" && body.detail.trim()) detail = body.detail;
    } catch {
      /* keep the status text */
    }
    throw new Error(detail);
  }
  const body = (await response.json()) as { reply: string };
  return body.reply;
}
