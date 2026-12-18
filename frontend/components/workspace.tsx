"use client";

import { useState } from "react";
import {
  answerQuestion,
  type ProjectView,
  type Question,
} from "@/lib/api";
import { QuorumApp } from "@/components/quorum-app";
import { useRoom } from "@/lib/room";

type Props = {
  view: ProjectView;
  source: "api" | "demo";
  projectId: string;
};

export function Workspace({ view, source }: Props) {
  const [openQuestions, setOpenQuestions] = useState(view.open_questions);
  const [answered, setAnswered] = useState<Question[]>([]);
  const { connected, room, send } = useRoom(view, [
    {
      id: view.project.id,
      name: view.project.name,
      client: view.project.client,
      needsInput: view.open_questions.length,
    },
  ]);
  const questions = connected ? room.view.open_questions : openQuestions;
  const saved = connected ? room.answered : answered;
  const question = questions[0];
  const sara = view.people.find((person) => person.name === "Sara") ?? view.people[0];

  function onAnswer(text: string) {
    if (!question || !sara) return;
    if (connected) {
      send({ type: "answer", questionId: question.id, answer: text, answeredBy: sara.id });
      return;
    }
    if (source !== "demo") {
      void answerQuestion(question.id, { answer: text, answered_by: sara.id }).catch(() => undefined);
    }
    const savedAnswer: Question = {
      ...question,
      answer: text,
      answered_by: sara.id,
      answered_at: new Date().toISOString(),
    };
    setOpenQuestions((current) => current.filter((item) => item.id !== question.id));
    setAnswered((current) => [savedAnswer, ...current]);
  }

  return (
    <QuorumApp answered={questions.length === 0 && Boolean(saved[0]?.answer)} onAnswer={onAnswer} />
  );
}
