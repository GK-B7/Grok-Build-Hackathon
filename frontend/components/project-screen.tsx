import { PROJECT_ID, getProjectView, type ProjectView } from "@/lib/api";
import { Workspace } from "@/components/workspace";

export async function ProjectScreen() {
  let view: ProjectView;
  try {
    view = await getProjectView(PROJECT_ID);
  } catch {
    return (
      <main className="flex h-screen items-center justify-center bg-[#F4F4F5] px-6 text-center font-[family-name:var(--font-instrument)] text-sm text-[#6A6F74]">
        The API is not reachable. Start it on port 8000, then reload this page.
      </main>
    );
  }

  return <Workspace initial={view} />;
}
