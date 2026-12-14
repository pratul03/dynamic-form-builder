"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface FormSelectProps {
  label?: string;
  name?: string;
  value: string;
  options: SelectOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  compact?: boolean;
}

export function FormSelect({
  label,
  name,
  value,
  options,
  onChange,
  placeholder = "Select an option",
  required,
  disabled,
  error,
  compact,
}: FormSelectProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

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

  return (
    <div className={compact ? "editor-control relative" : "field relative"} ref={containerRef}>
      {label && (
        <label htmlFor={id} className={compact ? undefined : "field-label"}>
          {label}
          {required && <span className="required">*</span>}
        </label>
      )}

      {name && <input type="hidden" name={name} value={value} />}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-card text-left transition outline-none ${
          compact ? "min-h-[36px] px-2.5 py-1.5 text-xs" : "min-h-[43px] px-3 py-2 text-[13px]"
        } ${
          open ? "border-ring ring-3 ring-ring/15" : "border-input hover:border-primary/50"
        } ${disabled ? "cursor-not-allowed bg-muted/60 opacity-70" : "cursor-pointer"}`}
      >
        <span className={selected ? "truncate text-foreground" : "truncate text-muted-foreground"}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-40 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border bg-card p-1.5 shadow-lg"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  isSelected
                    ? "bg-primary/10 font-semibold text-primary"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate">{opt.label}</div>
                  {opt.description && (
                    <div className="truncate text-[10px] font-normal text-muted-foreground">
                      {opt.description}
                    </div>
                  )}
                </div>
                {isSelected && <Check size={14} className="shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      )}

      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
