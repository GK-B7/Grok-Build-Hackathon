"use client";

import { useEffect, useState } from "react";
import { answerQuestion, getProjectView, type ProjectView } from "@/lib/api";
import { QuorumApp } from "@/components/quorum-app";

type Props = {
  initial: ProjectView;
};

export function Workspace({ initial }: Props) {
  const [view, setView] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      setView(await getProjectView(initial.project.id));
      setError(null);
    } catch {
      setError("Could not reload the project from the API.");
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      void reload();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [initial.project.id]);

  async function onAnswer(text: string) {
    const question = view.open_questions[0];
    if (!question) return;
    const task = view.tasks.find((item) => item.id === question.task_id);
    const personId =
      task?.assignee_id ??
      view.people.find((person) => person.name === "Sara")?.id ??
      view.people[0]?.id;
    if (!personId) return;
    await answerQuestion(question.id, { answer: text, answered_by: personId });
    await reload();
  }

  return (
    <>
      {error ? (
        <p className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1A1C21] px-4 py-2 text-sm text-white">
          {error}
        </p>
      ) : null}
      <QuorumApp
        answered={view.open_questions.length === 0}
        onAnswer={(text) => void onAnswer(text)}
      />
    </>
  );
}
