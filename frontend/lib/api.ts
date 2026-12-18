import type { components } from "./api-types";

export type ProjectView = components["schemas"]["ProjectView"];

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function getProjectView(id: string): Promise<ProjectView> {
  const response = await fetch(`${API_URL}/projects/${id}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`GET /projects/${id} failed (${response.status})`);
  }
  return response.json() as Promise<ProjectView>;
}

export async function postChat(message: string): Promise<string> {
  const response = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!response.ok) {
    throw new Error(`POST /chat failed (${response.status})`);
  }
  const body = (await response.json()) as { reply: string };
  return body.reply;
}
