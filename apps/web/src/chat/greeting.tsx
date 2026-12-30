import { useState } from "react";

const greetings = [
  "What should we build?",
  "What are we making today?",
  "What's the story?",
  "Where do we start?",
  "What's the first shot?",
] as const;

const pickGreeting = (): string =>
  greetings[Math.floor(Math.random() * greetings.length)] ?? greetings[0];

export function Greeting() {
  const [greeting] = useState(pickGreeting);
  return (
    <div className="@container grid min-h-0 flex-1 place-items-center px-5">
      <h2 className="text-center text-3xl font-medium text-balance @composer:text-4xl">
        {greeting}
      </h2>
    </div>
  );
}
