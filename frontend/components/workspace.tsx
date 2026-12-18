"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { answerQuestion, getProjectView, postChat, type ProjectView } from "@/lib/api";
import { boardFrom } from "@/lib/board";
import { QuorumApp } from "@/components/quorum-app";

type Props = {
  initial: ProjectView;
};

type Turn = { role: "user" | "manager"; text: string };

export function Workspace({ initial }: Props) {
  const [view, setView] = useState(initial);
  const viewKey = useRef(JSON.stringify(initial));
  const board = useMemo(() => boardFrom(view), [view]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [sending, setSending] = useState(false);

  async function reload() {
    try {
      const next = await getProjectView(initial.project.id);
      const key = JSON.stringify(next);
      if (key !== viewKey.current) {
        viewKey.current = key;
        setView(next);
      }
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
    if (!text || sending) return;
    setDraft("");
    setOpen(true);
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
      />
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-5 right-5 z-50 rounded-full bg-[#1A1C21] px-4 py-3 text-sm font-medium text-white"
      >
        Ask the manager
      </button>
      {open ? (
        <section className="fixed bottom-20 right-5 z-50 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col rounded-2xl bg-white text-[#1A1C21] shadow-2xl">
          <header className="flex items-center justify-between border-b border-black/10 px-4 py-3">
            <h2 className="text-sm font-semibold">Project manager</h2>
            <button type="button" onClick={() => setOpen(false)} className="text-sm">
              Close
            </button>
          </header>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            {turns.length === 0 ? (
              <p className="text-sm text-[#6A6F74]">
                Ask what the team is doing, or tell the manager to answer a question, assign a task, or leave a note.
              </p>
            ) : null}
            {turns.map((turn, index) => (
              <p key={`${turn.role}-${index}`} className={turn.role === "user" ? "self-end" : "self-start"}>
                <span className={`inline-block max-w-[90%] rounded-2xl px-3 py-2 text-sm ${turn.role === "user" ? "bg-[#1A1C21] text-white" : "bg-[#F4F4F5]"}`}>
                  {turn.text}
                </span>
              </p>
            ))}
            {sending ? <p className="text-sm text-[#6A6F74]">Thinking…</p> : null}
          </div>
          <form
            className="flex gap-2 border-t border-black/10 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <label className="sr-only" htmlFor="manager-message">
              Message the manager
            </label>
            <input
              id="manager-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask the manager"
              className="min-w-0 flex-1 rounded-full border border-black/15 px-3 py-2 text-sm"
            />
            <button type="submit" disabled={sending || !draft.trim()} className="rounded-full bg-[#1A1C21] px-3 py-2 text-sm text-white disabled:opacity-40">
              Send
            </button>
          </form>
        </section>
      ) : null}
    </>
  );
}
