"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getProjectView, postChat, type ProjectView } from "@/lib/api";

const PROJECT_ID = "00000000-0000-0000-0000-000000000001";

type Turn = { role: "user" | "manager"; text: string };

export function Board() {
  const [view, setView] = useState<ProjectView | null>(null);
  const [error, setError] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  async function load() {
    try {
      setView(await getProjectView(PROJECT_ID));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the project");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setDraft("");
    setSending(true);
    setTurns((current) => [...current, { role: "user", text: message }]);
    try {
      const reply = await postChat(message);
      setTurns((current) => [...current, { role: "manager", text: reply }]);
      await load();
    } catch (err) {
      setTurns((current) => [
        ...current,
        {
          role: "manager",
          text: err instanceof Error ? err.message : "The manager could not answer.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 md:flex-row">
      <section className="md:w-1/2">
        <h1 className="text-2xl font-semibold">{view?.project.name ?? "Project"}</h1>
        <p className="mt-1 text-sm opacity-70">{view?.project.client}</p>
        <p className="mt-3">{view?.project.client_request}</p>
        {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
        <ul className="mt-4 space-y-2">
          {view?.tasks.map((task) => (
            <li key={task.id} className="rounded border border-black/10 px-3 py-2">
              <span className="font-medium">{task.title}</span>
              <span className="ml-2 text-sm opacity-70">{task.status}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex min-h-80 flex-1 flex-col rounded border border-black/10">
        <h2 className="border-b border-black/10 px-3 py-2 font-medium">Manager</h2>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
          {turns.length === 0 ? (
            <p className="text-sm opacity-70">
              Ask what the team is doing, or tell the manager to answer a question, assign a task, or leave a note.
            </p>
          ) : null}
          {turns.map((turn, index) => (
            <p
              key={`${turn.role}-${index}`}
              className={turn.role === "user" ? "text-right" : "text-left"}
            >
              <span className="inline-block max-w-[90%] rounded bg-black/5 px-3 py-2 text-left">
                {turn.text}
              </span>
            </p>
          ))}
          {sending ? <p className="text-sm opacity-70">Thinking…</p> : null}
        </div>
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-black/10 p-3">
          <label className="sr-only" htmlFor="manager-message">
            Message the manager
          </label>
          <input
            id="manager-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask the manager"
            className="min-w-0 flex-1 rounded border border-black/15 px-3 py-2"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="rounded bg-black px-3 py-2 text-white disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </section>
    </main>
  );
}
