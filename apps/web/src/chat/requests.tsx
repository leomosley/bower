import type { Answer, Question } from "@b0wer/contracts";
import { useState } from "react";
import { call } from "../app/rpc.ts";
import { Button } from "../ui/button.tsx";
import { joinClasses } from "../ui/classes.ts";
import type { ContentOf } from "./blocks.ts";

const cardClasses = "grid gap-3 rounded-lg border border-edge bg-raised p-3";

const useAnswer = (projectId: string, itemId: string) => {
  const [isSending, setSending] = useState(false);
  const send = async (answer: Answer) => {
    setSending(true);
    await call((client) => client.AnswerRequest({ projectId, itemId, answer }));
    setSending(false);
  };
  return { isSending, send };
};

function QuestionField({
  question: { question, options, multiSelect },
  chosen,
  typed,
  onChoose,
  onType,
}: {
  question: Question;
  chosen: ReadonlyArray<string>;
  typed: string;
  onChoose: (chosen: ReadonlyArray<string>) => void;
  onType: (typed: string) => void;
}) {
  const toggle = (label: string) => {
    if (!multiSelect) {
      onChoose([label]);
      return;
    }
    onChoose(
      chosen.includes(label) ? chosen.filter((other) => other !== label) : [...chosen, label]
    );
  };
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 font-medium">{question}</legend>
      {options.map(({ label, description }) => (
        <button
          key={label}
          type="button"
          aria-pressed={chosen.includes(label)}
          onClick={() => toggle(label)}
          className="rounded-lg border border-line px-3 py-2 text-left transition-colors hover:bg-hover aria-pressed:border-accent aria-pressed:bg-selected"
        >
          {label}
          <span className="block text-xs text-quiet">{description}</span>
        </button>
      ))}
      <input
        aria-label={`Your own answer to: ${question}`}
        placeholder="Or type your own answer"
        value={typed}
        onChange={({ target }) => onType(target.value)}
        className="h-8 rounded-lg border border-line px-3 outline-none focus:border-edge"
      />
    </fieldset>
  );
}

export function QuestionsRequest({
  projectId,
  itemId,
  content: { questions, answers },
}: {
  projectId: string;
  itemId: string;
  content: ContentOf<"Questions">;
}) {
  const { isSending, send } = useAnswer(projectId, itemId);
  const [chosen, setChosen] = useState<Readonly<Record<string, ReadonlyArray<string>>>>({});
  const [typed, setTyped] = useState<Readonly<Record<string, string>>>({});

  if (answers) {
    return (
      <dl className={joinClasses(cardClasses, "gap-1")}>
        {questions.map(({ question }) => (
          <div key={question}>
            <dt className="text-quiet">{question}</dt>
            <dd>{answers[question] ?? "No answer"}</dd>
          </div>
        ))}
      </dl>
    );
  }

  const answerTo = ({ question, multiSelect }: Question): string => {
    const own = typed[question]?.trim() ?? "";
    const picked = own !== "" && !multiSelect ? [] : (chosen[question] ?? []);
    return [...picked, own].filter((part) => part !== "").join(", ");
  };
  const isComplete = questions.every((question) => answerTo(question) !== "");
  const submit = () =>
    send({
      answers: Object.fromEntries(
        questions.map((question) => [question.question, answerTo(question)])
      ),
    });

  return (
    <div className={cardClasses}>
      {questions.map((question) => (
        <QuestionField
          key={question.question}
          question={question}
          chosen={chosen[question.question] ?? []}
          typed={typed[question.question] ?? ""}
          onChoose={(labels) => setChosen({ ...chosen, [question.question]: labels })}
          onType={(text) => setTyped({ ...typed, [question.question]: text })}
        />
      ))}
      <Button
        variant="primary"
        className="justify-self-start"
        disabled={!isComplete || isSending}
        onClick={submit}
      >
        Answer
      </Button>
    </div>
  );
}
