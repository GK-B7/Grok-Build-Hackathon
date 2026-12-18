"use client";

import { useEffect, useRef, useState } from "react";
import type { ProjectView, Question } from "./api";

export function roomUrl() {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  if (typeof window === "undefined") return "ws://localhost:3001";
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.hostname}:3001`;
}

export type RoomMessage =
  | { type: "join"; personId: string | null }
  | {
      type: "create_task";
      title: string;
      assigneeId: string | null;
      agentId: string | null;
      actorId: string | null;
    }
  | {
      type: "update_task";
      taskId: string;
      status?: string;
      assigneeId?: string | null;
      agentId?: string | null;
      actorId: string | null;
    }
  | { type: "answer"; questionId: string; answer: string; answeredBy: string | null }
  | { type: "reset" }
  | { type: "open"; projectId: string };

export type ProjectSummary = {
  id: string;
  name: string;
  client: string;
  needsInput: number;
};

type RoomPayload = {
  view: ProjectView;
  answered: Question[];
  presence: string[];
  projects: ProjectSummary[];
};

export function useRoom(initial: ProjectView, projects: ProjectSummary[]) {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomPayload>({
    view: initial,
    answered: [],
    presence: [],
    projects,
  });
  const socket = useRef<WebSocket | null>(null);
  const you = useRef<string | null>(null);
  const watching = useRef(initial.project.id);

  useEffect(() => {
    let active = true;
    const ws = new WebSocket(roomUrl());
    socket.current = ws;
    ws.onopen = () => {
      if (!active) return;
      setConnected(true);
      ws.send(JSON.stringify({ type: "open", projectId: watching.current }));
      if (you.current) ws.send(JSON.stringify({ type: "join", personId: you.current }));
    };
    ws.onmessage = (event) => {
      if (!active) return;
      const message = JSON.parse(String(event.data)) as { type?: string } & RoomPayload;
      if (message.type === "state" && message.view) {
        setRoom((current) => {
          const projects = message.projects?.length ? message.projects : current.projects;
          if (message.view.project.id !== watching.current) return { ...current, projects };
          return {
            view: message.view,
            answered: message.answered ?? [],
            presence: message.presence ?? [],
            projects,
          };
        });
      }
    };
    ws.onclose = () => {
      if (!active) return;
      setConnected(false);
    };
    return () => {
      active = false;
      ws.close();
    };
  }, []);

  function send(message: RoomMessage) {
    const ws = socket.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(message));
    return true;
  }

  function join(personId: string) {
    you.current = personId;
    send({ type: "join", personId });
  }

  function open(projectId: string) {
    watching.current = projectId;
    send({ type: "open", projectId });
  }

  return { connected, room, send, join, open };
}
