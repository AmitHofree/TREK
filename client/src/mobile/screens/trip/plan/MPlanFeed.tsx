import { CalendarRange, ChevronsDownUp, ChevronsUpDown, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PluginDaySchedule } from '../../../../components/Plugins/PluginDaySchedule';
import { ContextMenu, useContextMenu } from '../../../../components/shared/ContextMenu';
import type { MPlanTimelineProps } from '../MTripShell';
import MPlanAddDayBar from './MPlanAddDayBar';
import MPlanFeedDay from './MPlanFeedDay';

/**
 * The plan tab's edit mode: the whole trip as one vertical rolling feed. Every
 * day is a collapsible section (MPlanFeedDay) in trip order under the shell's
 * floating day chips and top controls, and the days run on past them and past
 * the dock the way the list tabs' rows do — the dock's own scrim fades them out
 * under it (MTripShell). Go mode keeps the single-day swipe pager; this is the
 * planner's view, where the trip is scanned and shaped from top to bottom.
 */

interface MPlanFeedProps extends MPlanTimelineProps {
  /** One leg-mode menu for the whole feed, opened from whichever day's connector (#1281). */
  legMenu: ReturnType<typeof useContextMenu>;
  /** The plugin day-schedule contributions, one table shared by every day. */
  daySchedule: PluginDaySchedule;
}

/** Where the collapsed days of one trip's feed are kept between visits. */
const collapsedKey = (tripId: number): string => `plan-feed-collapsed-${tripId}`;

/** The collapsed set of the trip's last feed, empty when nothing was stored. */
function loadCollapsed(tripId: number): Set<number> {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(collapsedKey(tripId)) ?? '[]');
    return Array.isArray(ids) ? new Set(ids.filter((id): id is number => typeof id === 'number')) : new Set();
  } catch {
    return new Set();
  }
}

/** A quiet glass pill of the toolbar row above the days. */
const TOOLBAR_PILL =
  'inline-flex h-8 items-center gap-[5px] whitespace-nowrap rounded-full border border-[color:var(--m-gbr)] bg-[color:var(--m-glass)] px-[11px] text-[length:calc(12px*var(--fs-scale-caption,1))] font-semibold text-m-ink backdrop-blur-[24px] backdrop-saturate-[1.7] transition-transform active:scale-[.97] disabled:opacity-40';

export default function MPlanFeed({ planner, shell, legMenu, daySchedule }: MPlanFeedProps) {
  const { t, trip, can, days } = planner;
  const canEdit = can('day_edit', trip);

  // Collapsed sections, remembered per trip: leaving edit mode for the places
  // or for Travel and coming back keeps the trip folded as it was. Days a
  // reload no longer has simply never match; a new day starts expanded.
  const [collapsedDayIds, setCollapsedDayIds] = useState<Set<number>>(() => loadCollapsed(planner.tripId));
  useEffect(() => {
    try {
      sessionStorage.setItem(collapsedKey(planner.tripId), JSON.stringify([...collapsedDayIds]));
    } catch {
      /* a refusing session store (private mode) just does not persist the fold */
    }
  }, [planner.tripId, collapsedDayIds]);

  const toggleCollapse = useCallback((dayId: number) => {
    setCollapsedDayIds((prev) => {
      const next = new Set(prev);
      if (next.has(dayId)) next.delete(dayId);
      else next.add(dayId);
      return next;
    });
  }, []);

  const everyCollapsed = days.length > 0 && days.every((d) => collapsedDayIds.has(d.id));
  const toggleAll = useCallback(() => {
    setCollapsedDayIds((prev) => (days.some((d) => !prev.has(d.id)) ? new Set(days.map((d) => d.id)) : new Set()));
  }, [days]);

  // The sections, registered so a day picked in the rail can be scrolled to.
  const dayEls = useRef(new Map<number, HTMLElement>());
  const registerDay = useCallback((dayId: number, el: HTMLElement | null) => {
    if (el) dayEls.current.set(dayId, el);
    else dayEls.current.delete(dayId);
  }, []);

  // Entering the feed lands on the selected day at once — the switch from
  // Travel happened mid-trip — without touching the fold: a day folded on the
  // last visit stays folded. A day picked from then on, the chip rail above
  // all, glides to its section and unfolds it, the way a table of contents
  // jumps to its entry. Scrolling itself picks nothing: the chips follow the
  // selection, never the other way round.
  const alignedRef = useRef(false);
  useLayoutEffect(() => {
    const dayId = planner.selectedDayId;
    if (dayId == null) return;
    const el = dayEls.current.get(dayId);
    const first = !alignedRef.current;
    alignedRef.current = true;
    if (!first)
      setCollapsedDayIds((prev) => (prev.has(dayId) ? new Set([...prev].filter((id) => id !== dayId)) : prev));
    if (!el) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    // block:'start' plus the section's scroll-mt lands it under the day-chip
    // rail; the shell root is fixed with nothing behind it to scroll.
    el.scrollIntoView({ behavior: first || reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }, [planner.selectedDayId]);

  return (
    <div className="absolute inset-0">
      <ContextMenu menu={legMenu.menu} onClose={legMenu.close} />
      {/*
        One scroller under the floating chrome: the top padding holds the first
        day below the day chips, the bottom holds the last above the dock, and
        everything between rolls under both. The scroller itself opts the feed
        into the long-press drag bridge (#1997) — every expanded day's rows are
        draggable inside it, and the bridge's edge-scroll follows this scroller.
      */}
      <div
        data-plan-feed=""
        data-touch-drag=""
        className="h-full overflow-y-auto overflow-x-hidden overscroll-y-contain px-4 pb-[calc(var(--bottom-nav-h,84px)+20px)] pt-[calc(var(--m-safe-top,12px)+104px)] wide:px-6 wide:pb-[calc(env(safe-area-inset-bottom,0px)+20px)]"
      >
        {/* On a wide window the feed keeps a readable measure in the middle of the page,
            as the list tabs' cards do, while the scroller still spans it. */}
        <div className="wide:mx-auto wide:max-w-[760px]">
          {/* The edit toolbar: fold the trip, move days around, take back the last step. */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {days.length > 0 && (
              <button type="button" onClick={toggleAll} className={TOOLBAR_PILL}>
                {everyCollapsed ? (
                  <ChevronsUpDown size={13} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <ChevronsDownUp size={13} strokeWidth={2.2} aria-hidden="true" />
                )}
                {everyCollapsed ? t('dayplan.expandAll') : t('dayplan.collapseAll')}
              </button>
            )}
            <button type="button" onClick={() => shell.openSheet('days')} className={TOOLBAR_PILL}>
              <CalendarRange size={13} strokeWidth={2.2} aria-hidden="true" />
              {t('dayplan.reorderDays')}
            </button>
            <button
              type="button"
              onClick={() => void planner.handleUndo()}
              disabled={!planner.canUndo}
              title={planner.lastActionLabel ? t('undo.tooltip', { action: planner.lastActionLabel }) : undefined}
              className={`${TOOLBAR_PILL} ms-auto`}
            >
              <Undo2 size={13} strokeWidth={2.2} aria-hidden="true" />
              {t('undo.button')}
            </button>
          </div>

          {days.map((day, i) => (
            <MPlanFeedDay
              key={day.id}
              planner={planner}
              shell={shell}
              dayId={day.id}
              index={i}
              legMenu={legMenu}
              daySchedule={daySchedule}
              collapsed={collapsedDayIds.has(day.id)}
              onToggleCollapse={toggleCollapse}
              registerRef={registerDay}
            />
          ))}

          {/* A day more, at the end of the trip: the same actions the days sheet
              offers, so the feed does not dead-end at the last day. */}
          {canEdit && (
            <div className="rounded-[22px] border border-[color:var(--m-cbr)] bg-[color:var(--m-card)] p-3 backdrop-blur-[24px] backdrop-saturate-[1.6]">
              <MPlanAddDayBar planner={planner} t={t} locale={planner.locale} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
