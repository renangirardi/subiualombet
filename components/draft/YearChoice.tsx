import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";

type Props = {
  years: number[];
  year: number;
  disabled?: boolean;
  onChange: (year: number) => void;
};

export function YearChoice({ years, year, disabled, onChange }: Props) {
  return (
    <fieldset className={styles.years} disabled={disabled}>
      <legend>{messages.draft.yearLabel}</legend>
      {/* In calendar order, whichever is preselected. */}
      {[...years].sort().map((each) => (
        <label key={each}>
          <input
            type="radio"
            name="year"
            value={each}
            checked={each === year}
            onChange={() => onChange(each)}
          />
          {each}
        </label>
      ))}
    </fieldset>
  );
}
