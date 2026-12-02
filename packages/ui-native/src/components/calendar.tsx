import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import type { DateRange } from "../types";
import { Icon } from "./icon";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export type CalendarSelection = Date | Date[] | DateRange;

export type CalendarProps = Omit<ViewProps, "children"> & {
  mode?: "single" | "range" | "multiple";
  selected?: CalendarSelection;
  onSelect?: (value: CalendarSelection | undefined) => void;
  showOutsideDays?: boolean;
  fromYear?: number;
  toYear?: number;
  disablePast?: boolean;
  month?: Date;
  onMonthChange?: (month: Date) => void;
  className?: string;
  showInputField?: boolean;
};

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a?: Date, b?: Date) {
  return (
    !!a &&
    !!b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isBetween(date: Date, from?: Date, to?: Date) {
  if (!from || !to) return false;
  const value = startOfDay(date).getTime();
  const start = Math.min(startOfDay(from).getTime(), startOfDay(to).getTime());
  const end = Math.max(startOfDay(from).getTime(), startOfDay(to).getTime());
  return value > start && value < end;
}

function calendarDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  const days: Date[] = [];
  for (let index = 0; index < 42; index += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    days.push(day);
  }
  return days;
}

export function Calendar({
  mode = "single",
  selected,
  onSelect,
  showOutsideDays = true,
  fromYear = new Date().getFullYear() - 100,
  toYear = new Date().getFullYear() + 10,
  disablePast = false,
  month,
  onMonthChange,
  className,
  showInputField: _showInputField,
  ...props
}: CalendarProps) {
  const initialMonth = React.useMemo(() => {
    if (selected instanceof Date) return selected;
    if (Array.isArray(selected) && selected[0]) return selected[0];
    if (selected && !Array.isArray(selected) && selected.from) {
      return selected.from;
    }
    return new Date();
  }, []);

  const [internalMonth, setInternalMonth] = React.useState(initialMonth);
  const controlledMonth = month !== undefined;
  const visibleMonth = controlledMonth ? month : internalMonth;

  const setMonth = (next: Date) => {
    if (!controlledMonth) setInternalMonth(next);
    onMonthChange?.(next);
  };

  React.useEffect(() => {
    if (selected instanceof Date) setMonth(selected);
    else if (Array.isArray(selected) && selected[0]) setMonth(selected[0]);
    else if (selected && !Array.isArray(selected) && selected.from) {
      setMonth(selected.from);
    }
    // Only follow external selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    Array.isArray(selected) ? selected[0]?.getTime() : undefined,
    selected instanceof Date ? selected.getTime() : undefined,
    selected && !Array.isArray(selected) && !(selected instanceof Date)
      ? selected.from?.getTime()
      : undefined,
  ]);

  const today = startOfDay(new Date());
  const days = calendarDays(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth(),
  );

  const selectedDates = React.useMemo(() => {
    if (Array.isArray(selected)) return selected;
    return [];
  }, [selected]);

  const range =
    selected && !Array.isArray(selected) && !(selected instanceof Date)
      ? selected
      : undefined;

  const handleSelect = (date: Date) => {
    const value = startOfDay(date);
    if (mode === "multiple") {
      const exists = selectedDates.some((item) => sameDay(item, value));
      const next = exists
        ? selectedDates.filter((item) => !sameDay(item, value))
        : [...selectedDates, value];
      onSelect?.(next);
      return;
    }

    if (mode === "range") {
      if (!range?.from || range.to) {
        onSelect?.({ from: value });
      } else if (value < startOfDay(range.from)) {
        onSelect?.({ from: value, to: range.from });
      } else {
        onSelect?.({ from: range.from, to: value });
      }
      return;
    }

    onSelect?.(value);
  };

  const canGoPrevious =
    visibleMonth.getFullYear() > fromYear ||
    (visibleMonth.getFullYear() === fromYear && visibleMonth.getMonth() > 0);
  const canGoNext =
    visibleMonth.getFullYear() < toYear ||
    (visibleMonth.getFullYear() === toYear && visibleMonth.getMonth() < 11);

  return (
    <View
      className={cn(
        "rounded-lg border border-gray-300 bg-white p-3 dark:border-gray-600 dark:bg-gray-800",
        className,
      )}
      {...props}
    >
      <View className="mb-3 flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={!canGoPrevious}
          onPress={() =>
            setMonth(
              new Date(
                visibleMonth.getFullYear(),
                visibleMonth.getMonth() - 1,
                1,
              ),
            )
          }
          className={cn(
            "h-9 w-9 items-center justify-center rounded-md",
            !canGoPrevious && "opacity-40",
          )}
        >
          <Icon type="chevron-left" size="md" />
        </Pressable>
        <Text className="text-sm font-semibold text-dark dark:text-light">
          {MONTHS[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          disabled={!canGoNext}
          onPress={() =>
            setMonth(
              new Date(
                visibleMonth.getFullYear(),
                visibleMonth.getMonth() + 1,
                1,
              ),
            )
          }
          className={cn(
            "h-9 w-9 items-center justify-center rounded-md",
            !canGoNext && "opacity-40",
          )}
        >
          <Icon type="chevron-right" size="md" />
        </Pressable>
      </View>

      <View className="mb-1 flex-row">
        {WEEKDAYS.map((day) => (
          <View key={day} className="flex-1 items-center py-1">
            <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              {day}
            </Text>
          </View>
        ))}
      </View>

      <View className="flex-row flex-wrap">
        {days.map((date) => {
          const outside = date.getMonth() !== visibleMonth.getMonth();
          if (outside && !showOutsideDays) {
            return (
              <View key={date.toISOString()} className="w-[14.2857%] p-0.5" />
            );
          }
          const isSelected =
            (selected instanceof Date && sameDay(selected, date)) ||
            selectedDates.some((item) => sameDay(item, date)) ||
            sameDay(range?.from, date) ||
            sameDay(range?.to, date);
          const inRange = isBetween(date, range?.from, range?.to);
          const disabled =
            (disablePast && startOfDay(date) < today) ||
            date.getFullYear() < fromYear ||
            date.getFullYear() > toYear;

          return (
            <View key={date.toISOString()} className="w-[14.2857%] p-0.5">
              <CalendarDayButton
                date={date}
                isSelected={isSelected}
                isInRange={inRange}
                isToday={sameDay(date, today)}
                isOutside={outside}
                disabled={disabled}
                onPress={handleSelect}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

export type CalendarDayButtonProps = {
  date: Date;
  isSelected?: boolean;
  isInRange?: boolean;
  isToday?: boolean;
  isOutside?: boolean;
  disabled?: boolean;
  onPress?: (date: Date) => void;
  className?: string;
  children?: React.ReactNode;
};

export function CalendarDayButton({
  date,
  isSelected = false,
  isInRange = false,
  isToday = false,
  isOutside = false,
  disabled = false,
  onPress,
  className,
  children,
}: CalendarDayButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={date.toDateString()}
      accessibilityState={{ selected: isSelected, disabled }}
      disabled={disabled}
      onPress={() => onPress?.(date)}
      className={cn(
        "h-9 w-full items-center justify-center rounded-full",
        isInRange && "rounded-none bg-green-200/20",
        isSelected && "bg-green-200",
        isToday && !isSelected && "bg-gray-100 dark:bg-gray-700",
        isOutside && "opacity-40",
        disabled && "opacity-30",
        className,
      )}
    >
      {children ?? (
        <Text
          className={cn(
            "text-sm",
            isSelected
              ? "font-semibold text-white"
              : "text-dark dark:text-light",
          )}
        >
          {date.getDate()}
        </Text>
      )}
    </Pressable>
  );
}
