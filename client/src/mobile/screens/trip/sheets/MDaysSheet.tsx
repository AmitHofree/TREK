import { CalendarRange, Trash2 } from 'lucide-react'
import MSheet from '../../../components/MSheet'
import { ReorderStack } from '../plan/MPlanTimelineRows'
import MPlanAddDayBar from '../plan/MPlanAddDayBar'
import { INNER_CLS, TileHeader } from './MTripSheetUi'
import { useTranslation } from '../../../../i18n'
import { dayLabel } from '../../../../utils/dayLabel'
import type { MTripSheetsProps } from '../MTripShell'

/**
 * Day management sheet ('days'): move whole days up/down, add a day or delete
 * one, the mobile counterpart of the desktop DayReorderPopup and button-based
 * like the rest of the touch reordering (#1432). A day's places, notes and
 * bookings move with it (store handles that optimistically). Delete only asks;
 * the confirm sheet with what goes with the day is MTripSheets'.
 *
 * Adding sits under the list and stays in reach while the list scrolls; the
 * buttons are the ones the plan's edit-mode feed ends with too
 * (MPlanAddDayBar), so a day is added the same way from either place.
 */
export default function MDaysSheet({ planner, shell }: MTripSheetsProps) {
  const { t, locale } = useTranslation()
  const open = shell.sheet?.id === 'days'
  const canEditDays = planner.can('day_edit', planner.trip)
  const ordered = [...planner.days].sort((a, b) => (a.day_number ?? 0) - (b.day_number ?? 0))
  const deleteBlocked = planner.deleteDayBlocked

  const move = (from: number, to: number) => {
    if (to < 0 || to >= ordered.length || from === to) return
    const ids = ordered.map(d => d.id)
    const [moved] = ids.splice(from, 1)
    ids.splice(to, 0, moved)
    planner.handleReorderDays(ids)
  }

  return (
    <MSheet open={open} onClose={shell.closeSheet} variant="card" material="glass" ariaLabel={t('dayplan.reorderTitle')}>
      <div className="flex-none px-[18px] pt-4">
        <TileHeader
          icon={<CalendarRange size={19} strokeWidth={1.8} />}
          title={t('dayplan.reorderTitle')}
          sub={t('dayplan.reorderHint')}
          subWrap
          onClose={shell.closeSheet}
          closeLabel={t('common.close')}
        />
      </div>

      <div className="m-scroll-fade mt-2 min-h-0 flex-1 overflow-y-auto px-[18px] pb-[14px] pt-[14px]">
        <div className={`divide-y divide-[color:var(--m-rowbr)] overflow-hidden rounded-[18px] ${INNER_CLS}`}>
          {ordered.map((day, i) => {
            const title = dayLabel(day, i, t, locale)
            const secondary = day.title && day.date ? dayDate(day.date, locale) : null
            return (
            <div key={day.id} className="flex min-h-[52px] items-center gap-2.5 px-3 py-2">
              <span className="grid size-8 flex-none place-items-center rounded-full bg-[color:var(--m-ic)] text-caption font-semibold tabular-nums text-m-muted">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-medium">{title}</span>
                {secondary && secondary !== title && <span className="block truncate text-caption text-m-muted">{secondary}</span>}
              </span>
              {canEditDays && (
                <ReorderStack
                  onUp={() => move(i, i - 1)}
                  onDown={() => move(i, i + 1)}
                  canUp={i > 0}
                  canDown={i < ordered.length - 1}
                  t={t}
                />
              )}
              {canEditDays && (
                <button
                  type="button"
                  onClick={() => planner.handleDeleteDay(day.id)}
                  disabled={!!deleteBlocked}
                  aria-label={t('dayplan.deleteDay')}
                  title={deleteBlocked ?? undefined}
                  // 30px to the eye, 44px to the finger: the pseudo-element widens the hit area to the row's height.
                  className="relative flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-[color:var(--m-ic)] text-m-muted after:absolute after:-inset-[7px] active:text-[color:var(--m-st-danger)] disabled:opacity-30"
                >
                  <Trash2 size={13} strokeWidth={2.2} />
                </button>
              )}
            </div>
            )
          })}
        </div>
      </div>

      {canEditDays && (
        <div className="flex-none border-t border-[color:var(--m-rowbr)] px-[18px] pb-[16px] pt-[10px]">
          <MPlanAddDayBar planner={planner} t={t} locale={locale} hints={deleteBlocked ? [deleteBlocked] : undefined} />
        </div>
      )}
    </MSheet>
  )
}
