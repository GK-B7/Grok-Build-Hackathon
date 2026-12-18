import { Suspense } from "react";

import { getProjectView } from "@/lib/api";

const PROJECT_ID = "00000000-0000-0000-0000-000000000001";

export default function Home() {
  return (
    <Suspense fallback={<p>Loading the project…</p>}>
      <ProjectBoard />
    </Suspense>
  );
}

async function ProjectBoard() {
  const view = await getProjectView(PROJECT_ID);

  return (
    <main>
      <h1>{view.project.name}</h1>
      <p>{view.project.client}</p>
      <p>{view.project.client_request}</p>
      <ul>
        {view.tasks.map((task) => (
          <li key={task.id}>
            {task.title}: {task.status}
          </li>
        ))}
      </ul>
    </main>
  );
}
