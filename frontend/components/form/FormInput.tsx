"use client";

import React, { useId } from "react";

interface FormInputProps {
  label: string;
  name?: string;
  type?: "text" | "number" | "date" | "textarea";
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  unit?: string | null;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  isAuto?: boolean;
  hint?: string;
  error?: string;
}

export function FormInput({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
  unit,
  required,
  disabled,
  readOnly,
  isAuto,
  hint,
  error,
}: FormInputProps) {
  const id = useId();
  const inputName = name || id;

  return (
    <div className="field">
      <label htmlFor={id} className="field-label flex items-center gap-2">
        <span>
          {label}
          {required && <span className="required">*</span>}
        </span>
        {isAuto && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
            AUTO
          </span>
        )}
      </label>

      <div className={`input-wrap ${disabled || readOnly ? "bg-muted/60" : ""}`}>
        {type === "textarea" ? (
          <textarea
            id={id}
            name={inputName}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
          />
        ) : (
          <input
            id={id}
            name={inputName}
            type={type}
            step={type === "number" ? "any" : undefined}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
          />
        )}
        {unit && <span className="unit-suffix">{unit}</span>}
      </div>

      {hint && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
