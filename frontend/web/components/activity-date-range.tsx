"use client";
import { useEffect, useRef, useState } from "react";
import { CalendarDaysIcon, ChevronDownIcon, CheckIcon } from "lucide-react";
import { Button } from "@selfx/ui";
import { Calendar, type DateRange } from "@selfx/ui/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverPopup,
  PopoverTitle,
  PopoverDescription,
} from "@selfx/ui/popover";

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const dateKey = (value?: Date) => value?.toISOString().slice(0, 10) ?? "";
const readable = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
export function activityRangeLabel(from: string, through: string) {
  if (!from && !through) return "All time";
  if (!from) return `Through ${readable(day(through))}`;
  if (!through) return `From ${readable(day(from))}`;
  if (from === through) return readable(day(from));
  if (from.slice(0, 7) === through.slice(0, 7))
    return `${day(from).getUTCDate()}–${readable(day(through))}`;
  return `${readable(day(from))} – ${readable(day(through))}`;
}

export function ActivityDateRange({
  fromDate,
  throughDate,
  onChange,
}: {
  fromDate: string;
  throughDate: string;
  onChange: (value: { fromDate: string; throughDate: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange>();
  const [month, setMonth] = useState<Date>();
  const [wide, setWide] = useState(false);
  const mobileAnchor = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(min-width: 800px)");
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const today = day(new Date().toISOString().slice(0, 10));
  const presets = [
    { label: "Last 7 days", from: new Date(today.getTime() - 6 * 86400000) },
    { label: "Last 30 days", from: new Date(today.getTime() - 29 * 86400000) },
    {
      label: "This month",
      from: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)),
    },
  ];
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setRange(
            fromDate || throughDate
              ? {
                  from: fromDate ? day(fromDate) : undefined,
                  to: throughDate ? day(throughDate) : undefined,
                }
              : undefined,
          );
          const firstMonth = fromDate ? day(fromDate) : today;
          setMonth(
            new Date(
              Date.UTC(
                firstMonth.getUTCFullYear(),
                firstMonth.getUTCMonth(),
                1,
              ),
            ),
          );
        }
        setOpen(next);
      }}
    >
      <span
        ref={mobileAnchor}
        aria-hidden="true"
        className="pointer-events-none fixed top-3 left-3 block h-0 w-[calc(100vw-1.5rem)]"
      />
      <PopoverTrigger
        render={<Button variant="outline" />}
        aria-label="Date range"
        className="selfx-activity-date-trigger"
      >
        <CalendarDaysIcon aria-hidden="true" />
        <span>{activityRangeLabel(fromDate, throughDate)}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 text-muted-foreground"
        />
      </PopoverTrigger>
      <PopoverPopup
        className="selfx-date-range-popup"
        anchor={wide ? undefined : mobileAnchor}
        align={wide ? "end" : "center"}
      >
        <div className="selfx-date-range-heading">
          <PopoverTitle>Date range</PopoverTitle>
          <PopoverDescription>
            Select a period to explore activity.
          </PopoverDescription>
        </div>
        <div className="selfx-date-range-body">
          <aside
            aria-label="Quick date ranges"
            className="selfx-date-range-presets"
          >
            <span className="selfx-date-range-caption">Quick select</span>
            {presets.map((preset) => {
              const selected =
                dateKey(range?.from) === dateKey(preset.from) &&
                dateKey(range?.to) === dateKey(today);
              return (
                <Button
                  key={preset.label}
                  variant="ghost"
                  aria-pressed={selected}
                  onClick={() => {
                    setRange({ from: preset.from, to: today });
                    setMonth(
                      new Date(
                        Date.UTC(
                          preset.from.getUTCFullYear(),
                          preset.from.getUTCMonth(),
                          1,
                        ),
                      ),
                    );
                  }}
                >
                  {preset.label}
                  {selected ? <CheckIcon aria-hidden="true" /> : null}
                </Button>
              );
            })}
          </aside>
          <div className="selfx-date-range-calendar">
            <div className="selfx-date-range-preview" aria-live="polite">
              <div>
                <span>Start date</span>
                <strong>
                  {range?.from ? readable(range.from) : "Select date"}
                </strong>
              </div>
              <span aria-hidden="true">→</span>
              <div>
                <span>End date</span>
                <strong>
                  {range?.to ? readable(range.to) : "Select date"}
                </strong>
              </div>
            </div>
            <Calendar
              mode="range"
              selected={range}
              onSelect={setRange}
              month={month}
              onMonthChange={setMonth}
              numberOfMonths={wide ? 2 : 1}
              showOutsideDays={!wide}
              classNames={{ months: "selfx-calendar-months" }}
              captionLayout="dropdown"
              timeZone="UTC"
              autoFocus
            />
          </div>
        </div>
        <div className="selfx-date-range-footer">
          <div>
            <span>
              {activityRangeLabel(dateKey(range?.from), dateKey(range?.to))}
            </span>
            <small>UTC · inclusive dates</small>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              aria-label="Clear range"
              onClick={() => setRange(undefined)}
            >
              Clear
            </Button>
            <Button
              className="selfx-date-range-apply"
              aria-label="Apply range"
              disabled={Boolean(range && (!range.from || !range.to))}
              onClick={() => {
                onChange({
                  fromDate: dateKey(range?.from),
                  throughDate: dateKey(range?.to),
                });
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
