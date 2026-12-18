"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { answerQuestion, getProjectView, postChat, type ProjectView } from "@/lib/api";
import { boardFrom } from "@/lib/board";
import { QuorumApp, type ChatTurn } from "@/components/quorum-app";

type Props = {
  initial: ProjectView;
};

export function Workspace({ initial }: Props) {
  const [view, setView] = useState(initial);
  const board = useMemo(() => boardFrom(view), [view]);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);

  async function reload() {
    try {
      const next = await getProjectView(initial.project.id);
      // Same data: keep the old object so the screen does not redraw.
      setView((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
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

  async function ask(message: string) {
    const text = message.trim();
    if (!text || sendingRef.current) return;
    sendingRef.current = true;
    setTurns((current) => [...current, { role: "user", text }]);
    setSending(true);
    try {
      const reply = await postChat(text);
      setTurns((current) => [...current, { role: "manager", text: reply }]);
      await reload();
    } catch (err) {
      const detail = err instanceof Error ? err.message : "The manager could not answer.";
      setTurns((current) => [...current, { role: "manager", text: detail }]);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <>
      {error ? (
        <p className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1A1C21] px-4 py-2 text-sm text-white">
          {error}
        </p>
      ) : null}
      <QuorumApp
        board={board}
        answered={view.open_questions.length === 0}
        onAnswer={(text) => void onAnswer(text)}
        turns={turns}
        sending={sending}
        onAsk={(text) => void ask(text)}
      />
    </>
  );
}
