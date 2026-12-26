"use client";

import { useState, type InputHTMLAttributes } from "react";
import { dateLimits, todayOfGame } from "@/lib/draft/death";
import { messages } from "@/lib/messages/messages";
import own from "./death.module.css";
import field from "./pick.module.css";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  year: number;
};

/** The date of a death, which starts with today where that is in the year. */
export function DeathDateField({ id, year, ...wrong }: Props) {
  // Once, as the dialog opens.
  const [today] = useState(() => todayOfGame(new Date()));
  return (
    <>
      <label htmlFor={id}>{messages.death.dateLabel}</label>
      <input
        id={id}
        name="date"
        type="date"
        className={`${field.input} ${own.date}`}
        defaultValue={today.startsWith(`${year}-`) ? today : ""}
        {...dateLimits(year, today)}
        {...wrong}
      />
    </>
  );
}
