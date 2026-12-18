import type { components } from "./api-types";

export type ProjectView = components["schemas"]["ProjectView"];

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function getProjectView(id: string): Promise<ProjectView> {
  const response = await fetch(`${API_URL}/projects/${id}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`GET /projects/${id} failed (${response.status})`);
  }
  return response.json() as Promise<ProjectView>;
}
