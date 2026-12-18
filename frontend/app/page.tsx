import { Suspense } from "react";
import { ProjectScreen } from "@/components/project-screen";

function ScreenFallback() {
  return (
    <main className="flex h-screen items-center justify-center bg-[#F4F4F5] font-[family-name:var(--font-instrument)] text-sm text-[#6A6F74]">
      Loading the project…
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<ScreenFallback />}>
      <ProjectScreen />
    </Suspense>
  );
}
