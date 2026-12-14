"use client";

import React, { useId } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface FormSelectProps {
  label: string;
  name?: string;
  value: string;
  options: SelectOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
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
}: FormSelectProps) {
  const id = useId();
  const selectName = name || id;

  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="required">*</span>}
      </label>

      <div className={`input-wrap ${disabled ? "bg-muted/60" : ""}`}>
        <select
          id={id}
          name={selectName}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          required={required}
          disabled={disabled}
        >
          <option value="">{placeholder}</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
