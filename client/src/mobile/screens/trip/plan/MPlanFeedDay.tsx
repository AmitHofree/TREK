import type { LucideIcon } from 'lucide-react';
import {
  CalendarDays,
  ChevronDown,
  Map as MapIcon,
  MapPin,
  Pencil,
  PencilLine,
  Route,
  Ticket,
  TrainFront,
} from 'lucide-react';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { PluginDaySchedule } from '../../../../components/Plugins/PluginDaySchedule';
import { useContextMenu } from '../../../../components/shared/ContextMenu';
import { weatherIconFor } from '../../../../components/Weather/weatherIcons';
import { useSettingsStore } from '../../../../store/settingsStore';
import type { Day } from '../../../../types';
import { dayDate, dayHeadingParts } from '../../../../utils/dayLabel';
import MIconBtn from '../../../components/MIconBtn';
import type { MPlanTimelineProps } from '../MTripShell';
import { MPlanDayRows, StayChip } from './MPlanDayRows';
import MRouteAppsSheet from './MRouteAppsSheet';
import { useMPlanDayOpeners, useMPlanMapsAction } from './useMPlanDayOpeners';
import { useMPlanTimeline } from './useMPlanTimeline';

/**
 * One day of the plan's edit-mode rolling feed (MPlanFeed): a collapsible
 * frosted section — number badge, title, date and item count in the header,
 * stay chips under it, the day's rows and its compact action pills in the body.
 *
 * All data and mutations come from the shared useMPlanTimeline, exactly as the
 * go-mode timeline page reads it; only the lazy flags differ, because the feed
 * renders every day at once: a day asks for its route legs and its weather
 * once its section is near the viewport, and no day carries an up-next clock.
 */

/** How far beyond the viewport a day still loads its route and its weather. */
const LAZY_MARGIN = 400;

/**
 * Whether the section has come near the viewport, latched once it has: an
 * IntersectionObserver watches the section, and once it has been within reach
 * the day stays loaded — collapsing and expanding it again must not refetch.
 * Without an observer in the environment everything counts as near from the
 * start.
 */
function useNearViewport(): [RefObject<HTMLElement | null>, boolean] {
  const ref = useRef<HTMLElement | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: `${LAZY_MARGIN}px 0px` }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, near];
}

/**
 * The day's weather as a glyph. The lookup returns the element rather than a
 * component to render: a component chosen inside a render is a new component
 * type on every pass, which remounts it (react-hooks/static-components).
 */
function weatherGlyph(main: string | undefined) {
  const Icon = weatherIconFor(main);
  return <Icon size={13} strokeWidth={2} aria-hidden="true" />;
}

/** One compact action of a day's foot: add place/note/booking/transport, optimize, maps. */
function FeedPill({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 items-center gap-[5px] whitespace-nowrap rounded-full border border-[color:var(--m-rowbr)] bg-[color:var(--m-ic)] px-[11px] text-[length:calc(12px*var(--fs-scale-caption,1))] font-semibold text-m-ink transition-transform active:scale-[.97]"
    >
      <Icon size={12} strokeWidth={2.2} aria-hidden="true" />
      {label}
    </button>
  );
}

interface MPlanFeedDayProps {
  planner: MPlanTimelineProps['planner'];
  shell: MPlanTimelineProps['shell'];
  dayId: number;
  /** The day's place in the trip, for the number badge when the day has none. */
  index: number;
  legMenu: ReturnType<typeof useContextMenu>;
  daySchedule: PluginDaySchedule;
  collapsed: boolean;
  onToggleCollapse: (dayId: number) => void;
  /** Registers the section, so a day chip tapped in the rail scrolls to its day. */
  registerRef: (dayId: number, el: HTMLElement | null) => void;
}

export default function MPlanFeedDay({
  planner,
  shell,
  dayId,
  index,
  legMenu,
  daySchedule,
  collapsed,
  onToggleCollapse,
  registerRef,
}: MPlanFeedDayProps) {
  const [nearRef, near] = useNearViewport();
  const tl = useMPlanTimeline(planner, dayId, {
    computeRoute: near && !collapsed,
    fetchWeather: near,
    liveClock: false,
  });

  const day = tl.day;
  // A day deleted remotely is gone from the planner's days, so its section stops
  // rendering on the next pass; until then there is nothing left to draw.
  if (!day) return null;

  return (
    <section
      ref={(el) => {
        nearRef.current = el;
        registerRef(dayId, el);
      }}
      data-feed-day={dayId}
      // scroll-mt lands the section under the day-chip rail when a chip tap
      // scrolls to it (MPlanFeed).
      className="mb-3 scroll-mt-[calc(var(--m-safe-top,12px)+116px)] rounded-[22px] border border-[color:var(--m-cbr)] bg-[color:var(--m-card)] backdrop-blur-[24px] backdrop-saturate-[1.6]"
    >
      <FeedDayHeader
        planner={planner}
        shell={shell}
        tl={tl}
        day={day}
        index={index}
        collapsed={collapsed}
        onToggleCollapse={onToggleCollapse}
      />

      {!collapsed && (
        <div className="border-t border-[color:var(--m-rowbr)] px-3.5 pb-3 pt-1.5">
          <MPlanDayRows
            planner={planner}
            shell={shell}
            tl={tl}
            editing
            dragActive
            legMenu={legMenu}
            daySchedule={daySchedule}
          />
          {tl.merged.length === 0 && (
            // One quiet line, not the mascot: an empty day among its neighbours
            // is a fact of the plan, not the whole screen's story.
            <p className="py-3 text-center text-[length:calc(12px*var(--fs-scale-caption,1))] text-m-muted">
              {planner.t('dayplan.emptyDay')}
            </p>
          )}
          <FeedDayActions planner={planner} shell={shell} tl={tl} day={day} />
        </div>
      )}
    </section>
  );
}

/** The section's head: the fold, the day's name, date and count, its weather, overview and rename. */
function FeedDayHeader({
  planner,
  shell,
  tl,
  day,
  index,
  collapsed,
  onToggleCollapse,
}: {
  planner: MPlanTimelineProps['planner'];
  shell: MPlanTimelineProps['shell'];
  tl: ReturnType<typeof useMPlanTimeline>;
  day: Day;
  index: number;
  collapsed: boolean;
  onToggleCollapse: (dayId: number) => void;
}) {
  const { t, trip, can, locale } = planner;
  const { openStay, stayLabel } = useMPlanDayOpeners(planner, shell, tl);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const canEdit = can('day_edit', trip);
  const dateFirst = useSettingsStore((s) => s.settings.day_date_first === true);

  const n = day.day_number || index + 1;
  const date = day.date ? dayDate(day.date, locale) : null;
  const heading = dayHeadingParts(day.title || t('planner.dayN', { n }), date, dateFirst);
  // The name gives way when the line runs long, the date stays whole (#2920).
  const nameCls = 'min-w-0 truncate text-[length:calc(14px*var(--fs-scale-body,1))] font-semibold text-m-ink';
  const dateCls =
    'flex-none whitespace-nowrap font-geist text-[length:calc(11px*var(--fs-scale-caption,1))] font-semibold text-m-muted';

  const commitRename = () => {
    setRenaming(false);
    if (draft.trim() !== (day.title ?? '').trim()) tl.renameDay(draft);
  };

  // The chip says WHERE the forecast is for — a roadtrip day is ambiguous otherwise (#2167).
  const weatherLabel = tl.weatherPlaceName
    ? `${t('day.overview')} · ${t('day.weatherFor', { name: tl.weatherPlaceName })}`
    : t('day.overview');

  return (
    <>
      <div className="flex items-center gap-1 px-2.5 py-2">
        {renaming ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setRenaming(false);
            }}
            placeholder={t('mobileTrip.dayTitlePlaceholder')}
            className="min-w-0 flex-1 rounded-full border border-[color:var(--m-rowbr)] bg-[color:var(--m-ic)] px-[11px] py-1 text-[length:calc(13px*var(--fs-scale-body,1))] font-semibold text-m-ink outline-none placeholder:text-m-faint"
          />
        ) : (
          <button
            type="button"
            onClick={() => onToggleCollapse(day.id)}
            aria-expanded={!collapsed}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-[16px] px-2 py-[7px] text-start transition-transform active:scale-[.99]"
          >
            <ChevronDown
              size={15}
              strokeWidth={2.2}
              aria-hidden="true"
              className={`flex-none text-m-faint transition-transform motion-reduce:transition-none ${collapsed ? '' : 'rotate-180'}`}
            />
            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[color:var(--m-ic)] font-geist text-[length:calc(11px*var(--fs-scale-caption,1))] font-bold text-m-muted">
              {n}
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
              {heading.nameFirst ? (
                <>
                  <span dir="auto" className={nameCls}>
                    {heading.primary}
                  </span>
                  {heading.secondary && <span className={dateCls}>{heading.secondary}</span>}
                </>
              ) : (
                <>
                  {heading.secondary && <span className={dateCls}>{heading.secondary}</span>}
                  <span dir="auto" className={nameCls}>
                    {heading.primary}
                  </span>
                </>
              )}
            </span>
            {tl.merged.length > 0 && (
              // A bare figure: the day's planned items, kept from the button's
              // accessible name (the title and date around it say what it counts).
              <span
                aria-hidden="true"
                className="flex h-[18px] min-w-[18px] flex-none items-center justify-center rounded-full bg-[color:var(--m-ic)] px-[5px] font-geist text-[length:calc(10px*var(--fs-scale-caption,1))] font-bold text-m-muted"
              >
                {tl.merged.length}
              </span>
            )}
          </button>
        )}
        {!renaming && tl.weatherTemp != null && (
          <button
            type="button"
            onClick={() => shell.openSheet('day', { dayId: day.id })}
            aria-label={weatherLabel}
            title={tl.weatherPlaceName || undefined}
            className="flex h-7 flex-none items-center gap-1 rounded-full border border-[color:var(--m-rowbr)] bg-[color:var(--m-ic)] px-2.5 font-geist text-[length:calc(11px*var(--fs-scale-caption,1))] font-semibold text-m-ink"
          >
            {weatherGlyph(tl.weather?.main)}
            {tl.weatherTemp}°
          </button>
        )}
        {!renaming && (
          <MIconBtn
            variant="neutral"
            size={32}
            onClick={() => shell.openSheet('day', { dayId: day.id })}
            ariaLabel={t('day.overview')}
          >
            <CalendarDays size={15} strokeWidth={2} />
          </MIconBtn>
        )}
        {!renaming && canEdit && (
          <MIconBtn
            variant="neutral"
            size={32}
            onClick={() => {
              setDraft(day.title ?? '');
              setRenaming(true);
            }}
            ariaLabel={t('mobileTrip.renameDay')}
          >
            <Pencil size={13} strokeWidth={2.2} />
          </MIconBtn>
        )}
      </div>

      {tl.hotelChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-3.5 pb-2.5">
          {tl.hotelChips.map((chip) => (
            <StayChip key={chip.key} chip={chip} onOpen={openStay} label={stayLabel(chip)} />
          ))}
        </div>
      )}
    </>
  );
}

/** The section's foot: the day's compact action pills and the Maps sheet behind them. */
function FeedDayActions({
  planner,
  shell,
  tl,
  day,
}: {
  planner: MPlanTimelineProps['planner'];
  shell: MPlanTimelineProps['shell'];
  tl: ReturnType<typeof useMPlanTimeline>;
  day: Day;
}) {
  const { t, trip, can } = planner;
  const canEditPlaces = can('place_edit', trip);
  const canEditBookings = can('reservation_edit', trip);
  const { openMaps, mapsOpen, closeMaps } = useMPlanMapsAction(tl);
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-[6px]">
        {canEditPlaces && <FeedPill icon={MapPin} label={t('mobileTrip.addPlaceShort')} onClick={tl.addPlace} />}
        <FeedPill
          icon={PencilLine}
          label={t('mobileTrip.addNoteShort')}
          onClick={() => shell.openSheet('note', { dayId: day.id })}
        />
        {canEditBookings && <FeedPill icon={Ticket} label={t('mobileTrip.addBookingShort')} onClick={tl.addBooking} />}
        <FeedPill icon={TrainFront} label={t('mobileTrip.addTransportShort')} onClick={tl.addTransport} />
        <FeedPill icon={Route} label={t('dayplan.optimize')} onClick={() => void tl.optimize()} />
        {tl.canExportRoute && tl.routeTargets.length > 0 && (
          <FeedPill icon={MapIcon} label={t('mobileTrip.maps')} onClick={openMaps} />
        )}
      </div>
      <MRouteAppsSheet open={mapsOpen} onClose={closeMaps} targets={tl.routeTargets} t={t} />
    </>
  );
}
