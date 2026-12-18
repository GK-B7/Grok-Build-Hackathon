import { PROJECT_ID, getProjectView, type ProjectView } from "@/lib/api";
import { demoProjectView } from "@/lib/demo";
import { Workspace } from "@/components/workspace";

export async function ProjectScreen() {
  let view: ProjectView;
  let source: "api" | "demo" = "api";
  try {
    view = await getProjectView(PROJECT_ID);
  } catch {
    view = demoProjectView();
    source = "demo";
  }

  return <Workspace view={view} source={source} projectId={PROJECT_ID} />;
}
