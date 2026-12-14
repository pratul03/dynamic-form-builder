"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";

interface FormDatePickerProps {
  label: string;
  name?: string;
  value: string; // YYYY-MM-DD
  onChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  error?: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function toIso(year: number, month: number, day: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function formatDisplay(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${pad(d)} ${MONTH_NAMES[m - 1].slice(0, 3)} ${y}`;
}

export function FormDatePicker({
  label,
  name,
  value,
  onChange,
  required,
  disabled,
  error,
}: FormDatePickerProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initialDate = useMemo(() => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso?: string }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIso(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return toIso(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="field relative" ref={containerRef}>
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="required">*</span>}
      </label>

      {name && <input type="hidden" name={name} value={value} />}

      <div
        className={`flex min-h-[43px] w-full items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-[13px] transition ${
          open ? "border-ring ring-3 ring-ring/15" : "border-input hover:border-primary/50"
        } ${disabled ? "cursor-not-allowed bg-muted/60 opacity-70" : ""}`}
      >
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          onClick={() => {
            if (disabled) return;
            setViewYear(initialDate.year);
            setViewMonth(initialDate.month);
            setOpen((prev) => !prev);
          }}
          className="flex flex-1 items-center justify-between text-left outline-none"
        >
          <span className={value ? "text-foreground" : "text-muted-foreground"}>
            {value ? formatDisplay(value) : "Select a date"}
          </span>
          <Calendar size={15} className="text-muted-foreground" />
        </button>

        {value && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={() => onChange?.("")}
            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-72 rounded-xl border bg-card p-3.5 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-semibold">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold text-muted-foreground">
            {DAY_LABELS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} />;
              }
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange?.(cell.iso!);
                    setOpen(false);
                  }}
                  className={`flex h-8 w-full items-center justify-center rounded-lg transition ${
                    isSelected
                      ? "bg-primary font-semibold text-primary-foreground"
                      : isToday
                      ? "border border-primary/40 font-medium text-primary hover:bg-primary/10"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                onChange?.("");
                setOpen(false);
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                onChange?.(todayIso);
                setOpen(false);
              }}
              className="font-semibold text-primary hover:underline"
            >
              Today
            </button>
          </div>
        </div>
      )}

      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
