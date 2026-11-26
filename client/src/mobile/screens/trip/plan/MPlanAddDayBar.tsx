import { CalendarPlus, Plus } from 'lucide-react';
import type { TranslationFn } from '../../../../types';
import { dayDate } from '../../../../utils/dayLabel';
import type { TripPlanner } from '../MTripShell';

/** A 44px pill, the tap size of the sheet's other actions; the label never wraps, the row does. */
const PILL =
  'inline-flex h-11 flex-1 basis-auto items-center justify-center gap-[6px] whitespace-nowrap rounded-full px-4 text-[length:calc(13px*var(--fs-scale-body,1))] font-semibold disabled:opacity-40';
const PILL_MAIN = `${PILL} bg-m-act text-m-actfg`;
const PILL_QUIET = `${PILL} border border-[color:var(--m-rowbr)] bg-[color:var(--m-ic)] text-m-ink`;

/**
 * The add-day actions: on a trip with dates the next date, which extends the
 * trip, and a day without a date, with one line above them saying what the
 * dated one does; without dates a single plain day. Both the days sheet's
 * footer and the end of the plan's edit-mode feed offer them, so the two
 * cannot drift on what adding a day means. The dated pill shows only its date
 * beside the calendar icon, so both pills stand side by side in every
 * language; its accessible name keeps the whole action.
 *
 * The copy and the locale come in as props: the sheet reads them from its own
 * TranslationProvider, the feed from the planner.
 */
export default function MPlanAddDayBar({
  planner,
  t,
  locale,
  hints,
}: {
  planner: TripPlanner;
  t: TranslationFn;
  locale: string;
  hints?: string[];
}) {
  const { dayAdd, handleAddDay } = planner;
  const addOff = dayAdd.busy || !!dayAdd.blocked;
  const date = dayAdd.nextDate ? (dayDate(dayAdd.nextDate, locale) ?? dayAdd.nextDate) : null;
  // The lines above the buttons: why adding is off, and what the dated one
  // does. Offline the caller's own line can say the same sentence; shown once.
  const addLine = dayAdd.blocked ?? (date ? (dayAdd.datedBlocked ?? t('dayplan.addDatedDayHint', { date })) : null);
  const captions = [...(hints ?? []), addLine].filter((n, i, all): n is string => !!n && all.indexOf(n) === i);

  return (
    <div>
      {captions.map((line) => (
        <p key={line} className="mb-[8px] text-[length:calc(11px*var(--fs-scale-caption,1))] leading-snug text-m-muted">
          {line}
        </p>
      ))}
      <div className="flex flex-wrap gap-[8px]">
        {date ? (
          <>
            <button
              type="button"
              onClick={dayAdd.onAddDated}
              disabled={addOff || !!dayAdd.datedBlocked}
              aria-label={t('dayplan.addDatedDay', { date })}
              className={PILL_MAIN}
            >
              <CalendarPlus size={15} strokeWidth={2.2} aria-hidden="true" />
              {date}
            </button>
            <button type="button" onClick={() => handleAddDay()} disabled={addOff} className={PILL_QUIET}>
              <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
              {t('dayplan.addUndatedDay')}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => handleAddDay()} disabled={addOff} className={PILL_MAIN}>
            <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
            {t('dayplan.addDay')}
          </button>
        )}
      </div>
    </div>
  );
}
