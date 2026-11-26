import { useState } from 'react'
import { CalendarDays, ChevronRight } from 'lucide-react'
import { useContextMenu, ContextMenu } from '../../../../components/shared/ContextMenu'
import MarkdownText from '../../../../components/shared/MarkdownText'
import { fmtTransitDuration } from '../../../../components/Planner/transitDisplay'
import { formatTime } from '../../../../utils/formatters'
import { useMPlanTimeline, type MPlanTimelineController } from './useMPlanTimeline'
import { weatherIconFor } from '../../../../components/Weather/weatherIcons'
import type { HotelChip } from './planTimelineModel'
import { useTouchDragBridge } from '../../../../hooks/useTouchDragBridge'
import { useIsTouch } from '../../../../hooks/useIsTouch'
import { MPlanDayRows, StayChip } from './MPlanDayRows'
import { GLASS_CHIP, useMPlanDayOpeners } from './useMPlanDayOpeners'
import { usePluginDaySchedule } from '../../../../components/Plugins/PluginDaySchedule'
import MDancingTrek from '../../../components/MDancingTrek'
import MDayPager from '../../../components/MDayPager'
import MPlanFeed from './MPlanFeed'
import { edgeFadeClass, useEdgeFade } from '../../../components/useEdgeFade'
import { useDayPreviewStore } from '../../../dayPreviewStore'
import type { MPlanTimelineProps } from '../MTripShell'
import type { Assignment } from '../../../../types'

/**
 * The plan tab's day timeline, in its two modes:
 *
 * — Travel (go), the mode the road is read in: one day at a time, swiped like
 *   pages (#2051) under the UP-NEXT card, inside the frosted day card.
 *
 * — Plan (edit), the mode the trip is shaped in: the vertical rolling feed
 *   (MPlanFeed) — every day a collapsible section, all of it one scroll.
 *
 * The rows of a day are shared (MPlanDayRows), so the two modes cannot drift on
 * what a day's plan looks like; the chrome around them is each mode's own. A
 * member who cannot edit days never reaches the feed — the segment keeps them
 * in Travel, exactly as before.
 */

export default function MPlanTimeline({ planner, shell }: MPlanTimelineProps) {
  const { t, trip, can } = planner
  const editing = shell.mode === 'edit' && can('day_edit', trip)
  // Per-segment travel mode (#1281): one menu for the whole screen, opened from
  // whichever day's connector is tapped.
  const legMenu = useContextMenu()
  // Plugin time contributions in the day plan (dayScheduleProvider hook) —
  // slotted under their anchor rows, same as the desktop sidebar.
  const daySchedule = usePluginDaySchedule(planner.tripId)
  // Long-press drag reordering (#1997). Armed only in edit mode — the feed —
  // so go-mode taps, map pans and plain list scrolling keep the gesture, which
  // is what kept #1432/#1440 from coming back. Coarse pointers only (see
  // useMPlanDayRows for the rest of the contract).
  const isTouch = useIsTouch()
  useTouchDragBridge(editing && isTouch)
  const setDayPreview = useDayPreviewStore(s => s.setDayId)

  if (editing) {
    return <MPlanFeed planner={planner} shell={shell} legMenu={legMenu} daySchedule={daySchedule} />
  }

  return (
    <div className="absolute inset-0">
      <ContextMenu menu={legMenu.menu} onClose={legMenu.close} />
      {/* Swipe the days like pages (#2051): the one-handed way to the next day,
          since the chip rail is pinned to the top of the screen. */}
      <MDayPager
        days={planner.days}
        selectedDayId={planner.selectedDayId}
        // skipFit, exactly like the chip tap in plan view: the map underneath stays
        // mounted, and re-framing it here would move it somewhere nobody asked for.
        onSelectDay={dayId => planner.handleSelectDay(dayId, true)}
        onPreview={setDayPreview}
        locked={legMenu.menu != null}
        describeDay={(i, n) => t('mobileTrip.dayAnnounce', { current: i + 1, total: n })}
        renderDay={dayId => (
          <PlanDayPage
            planner={planner}
            shell={shell}
            dayId={dayId}
            legMenu={legMenu}
            daySchedule={daySchedule}
          />
        )}
      />
    </div>
  )
}

/**
 * One day of the go-mode timeline: the UP-NEXT card, then the frosted card with
 * the day header and the day's rows. The pager draws the current day and its
 * two neighbours with this; only the current one is live, the others are inert
 * previews of the same markup so the page that slides in is exactly what lands.
 */
function PlanDayPage({ planner, shell, dayId: pageDayId, legMenu, daySchedule }: MPlanTimelineProps & {
  dayId: number | null
  legMenu: ReturnType<typeof useContextMenu>
  daySchedule: ReturnType<typeof usePluginDaySchedule>
}) {
  const tl = useMPlanTimeline(planner, pageDayId)
  const { t } = planner
  const { openPlace, openStay, stayLabel } = useMPlanDayOpeners(planner, shell, tl)
  const day = tl.day
  // Mirrors MDaySheet's own label so the pill and the sheet it opens agree.
  const dayLabel = day
    ? day.title || t('planner.dayN', { n: day.day_number || planner.days.indexOf(day) + 1 })
    : ''

  const [cardScroll, setCardScroll] = useState<HTMLDivElement | null>(null)
  const cardFade = useEdgeFade(cardScroll, 'y')

  return (
    <>
      {/* One column under the day chips: the UP-NEXT card, then the timeline card
          filling the rest, 12px apart whatever height the card above it has. A day
          without an up-next starts the timeline right under the chips. On a wide
          window the column ends where the rail does. Beside the map the card is the
          pane and runs down to that line, as the places list does; across the page
          it is as tall as its day, so a short day leaves no empty card under it. */}
      <div className="absolute inset-x-4 flex flex-col gap-3 top-[calc(var(--m-safe-top,12px)+102px)] bottom-[calc(env(safe-area-inset-bottom,0px)+90px)] wide:bottom-[calc(env(safe-area-inset-bottom,0px)+12px)]">
        <UpNextCard tl={tl} t={t} onOpen={openPlace} />

        {/* The frame and the scroller are two boxes, so the fade where a row runs on
            past the card's edge takes the rows and leaves the card's own edge whole. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[color:var(--m-cbr)] bg-[color:var(--m-card)] backdrop-blur-[24px] backdrop-saturate-[1.6] wide:flex-initial split:flex-1">
          <div
            ref={setCardScroll}
            data-timeline-card=""
            className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-3.5 pb-2 pt-1 ${edgeFadeClass(cardFade, 'y')}`}
          >
            {day && (
              <TimelineHeader
                tl={tl}
                // Go mode names the day right here, in the pill itself.
                dayLabel={dayLabel}
                openLabel={t('day.overview')}
                // The chip still opens the day sheet, but its accessible name says
                // WHERE the forecast is for — a roadtrip day is ambiguous otherwise (#2167).
                weatherLabel={tl.weatherPlaceName
                  ? `${t('day.overview')} · ${t('day.weatherFor', { name: tl.weatherPlaceName })}`
                  : undefined}
                onOpenDay={() => shell.openSheet('day', { dayId: day.id })}
                onOpenStay={openStay}
                stayLabel={stayLabel}
              />
            )}

            <MPlanDayRows
              planner={planner}
              shell={shell}
              tl={tl}
              editing={false}
              dragActive={false}
              legMenu={legMenu}
              daySchedule={daySchedule}
            />

            {tl.rows.length === 0 && (
              <div className="flex min-h-full flex-1 flex-col items-center justify-center py-8 text-center">
                <MDancingTrek scene="guide" className="mb-2" />
                <p className="font-geist text-[0.8125rem] font-medium text-m-muted">{t('dayplan.emptyDay')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

/** Go mode: the next stop with a live countdown (only counting down on today's day). */
function UpNextCard({ tl, t, onOpen }: {
  tl: MPlanTimelineController
  t: MPlanTimelineProps['planner']['t']
  onOpen: (assignment: Assignment) => void
}) {
  const upNext = tl.upNext
  if (!upNext) return null
  const place = upNext.assignment.place
  const time = place?.place_time ? formatTime(place.place_time.slice(0, 5), tl.language, tl.timeFormat) : ''
  const sub = place?.address || place?.description || ''

  return (
    <button
      type="button"
      onClick={() => onOpen(upNext.assignment)}
      // The same surface as the timeline card under it: the two are one plan, and
      // the place at the top plus the round arrow already say which stop is next.
      className="flex-none cursor-pointer rounded-[22px] border border-[color:var(--m-cbr)] bg-[color:var(--m-card)] px-4 py-3.5 text-start backdrop-blur-[24px] backdrop-saturate-[1.6] transition-transform active:scale-[.99]"
    >
      <div className="flex items-center justify-between">
        <span className="whitespace-nowrap font-geist text-[0.65625rem] font-bold uppercase tracking-[.08em] text-m-muted">
          {t('mobileTrip.upNext')}
        </span>
        {upNext.minutesUntil != null && (
          <span className="whitespace-nowrap rounded-full bg-[color:var(--m-ic)] px-2 py-[2px] text-[0.6875rem] font-semibold">
            {t('mobileTrip.inCountdown', { time: fmtTransitDuration(upNext.minutesUntil * 60, t) })}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            {time && (
              <span className="flex-none whitespace-nowrap rounded-[6px] bg-[color:var(--m-ic)] px-[7px] py-[2px] font-geist text-[0.71875rem] font-semibold">
                {time}
              </span>
            )}
            <span dir="auto" className="min-w-0 truncate text-[1.125rem] font-bold">{place?.name}</span>
          </div>
          {sub && <MarkdownText clamp className="mt-[2px] font-geist text-[0.75rem] text-m-muted">{sub}</MarkdownText>}
        </div>
        <span className="ms-2 flex h-8 w-8 flex-none items-center justify-center rounded-full bg-m-act text-m-actfg">
          <ChevronRight size={16} strokeWidth={2.4} />
        </span>
      </div>
    </button>
  )
}

/**
 * Card header: the day pill that opens the day sheet, the accommodation chips
 * (check-out / check-in / stay) and the weather chip.
 *
 * The day pill leads unconditionally. It used to be the accommodation chip that
 * carried this, which left a day without a stay (and, with no weather either,
 * the whole header) with no way into the day sheet at all (#2004). Since then
 * the stay chips have a target of their own: tapping a hotel opens that stay,
 * not the day (#2210). Only the weather chip still shares the day pill's target.
 */
function TimelineHeader({ tl, dayLabel, openLabel, weatherLabel, onOpenDay, onOpenStay, stayLabel }: {
  tl: MPlanTimelineController
  dayLabel: string
  openLabel: string
  /** Weather-chip label naming the forecast's anchor place (#2167); falls back to openLabel. */
  weatherLabel?: string
  onOpenDay: () => void
  onOpenStay: (chip: HotelChip) => void
  stayLabel: (chip: HotelChip) => string
}) {
  const WeatherIcon = weatherIconFor(tl.weather?.main)
  const [strip, setStrip] = useState<HTMLSpanElement | null>(null)
  const stripFade = useEdgeFade(strip)
  return (
    <div className="flex items-center gap-1.5 border-b border-[color:var(--m-rowbr)] px-0.5 py-[9px]">
      {/* The one horizontal scroller inside the day pager. Nested scrolling is
          the browser's: while the chips overflow they pan first, and the pager
          takes over at their end or when they fit. The ends fade while more
          waits behind them. */}
      <span ref={setStrip} className={`flex min-w-0 items-center gap-1.5 overflow-x-auto ${edgeFadeClass(stripFade)}`}>
        {/* The day's pill, with its name: go mode names the day nowhere else. */}
        <button
          type="button"
          onClick={onOpenDay}
          aria-label={openLabel}
          // No widened hit area here: inside the scrolling chip strip it would add
          // a few pixels of sideways scroll.
          className={`${GLASS_CHIP} gap-[5px] px-2.5`}
        >
          <CalendarDays size={13} strokeWidth={2.2} className="text-m-muted" />
          {dayLabel}
          <ChevronRight size={11} strokeWidth={2.4} aria-hidden="true" className="text-m-faint" />
        </button>
        {/* A stay's name stands whole: two stays and the weather rarely fit a
            phone, and a name cut to a letter or two said nothing, so the strip
            scrolls instead of squeezing the chips. */}
        {tl.hotelChips.map(chip => (
          <StayChip key={chip.key} chip={chip} onOpen={onOpenStay} label={stayLabel(chip)} />
        ))}
      </span>
      {tl.weatherTemp != null && (
        <button
          type="button"
          onClick={onOpenDay}
          aria-label={weatherLabel || openLabel}
          title={tl.weatherPlaceName || undefined}
          className={`${GLASS_CHIP} ms-auto gap-1 px-2.5`}
        >
          <WeatherIcon size={13} strokeWidth={2} />
          {tl.weatherTemp}°
        </button>
      )}
    </div>
  )
}
