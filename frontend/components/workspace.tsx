"use client";

import { useEffect, useState } from "react";
import {
  answerQuestion,
  getProjectView,
  type ProjectView,
} from "@/lib/api";
import { PrototypeApp } from "@/components/prototype-app";

type Props = {
  view: ProjectView;
  source: "api" | "demo";
  projectId: string;
};

export function Workspace({ view: initial, source, projectId }: Props) {
  const [view, setView] = useState(initial);

  async function reload() {
    if (source === "demo") return;
    try {
      setView(await getProjectView(projectId));
    } catch {
      // Keep the last board if the API is briefly down.
    }
  }

  useEffect(() => {
    if (source === "demo") return;
    const timer = setInterval(() => {
      void reload();
    }, 5000);
    return () => clearInterval(timer);
  }, [source, projectId]);

  function onAnswer(text: string) {
    const question = view.open_questions[0];
    const person = view.people.find((item) => item.name === "Sara") ?? view.people[0];
    if (!question || !person || source === "demo") return;
    void answerQuestion(question.id, { answer: text, answered_by: person.id }).then(() => reload());
  }

  return (
    <PrototypeApp
      project={view}
      onAnswer={onAnswer}
      onReset={() => {
        void reload();
      }}
      onRefresh={() => {
        void reload();
      }}
    />
  );
}
