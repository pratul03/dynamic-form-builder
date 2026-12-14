"use client";

import React, { useId } from "react";

export interface ChoiceOption {
  value: string;
  label: string;
}

interface FormChoiceGroupProps {
  mode: "radio" | "checkbox";
  label: string;
  name?: string;
  options: ChoiceOption[];
  selectedValue?: string;
  selectedValues?: string[];
  onChangeSingle?: (value: string) => void;
  onChangeMulti?: (values: string[]) => void;
  required?: boolean;
  disabled?: boolean;
  error?: string;
}

export function FormChoiceGroup({
  mode,
  label,
  name,
  options,
  selectedValue = "",
  selectedValues = [],
  onChangeSingle,
  onChangeMulti,
  required,
  disabled,
  error,
}: FormChoiceGroupProps) {
  const groupId = useId();
  const groupName = name || groupId;

  const toggleMulti = (val: string, checked: boolean) => {
    if (!onChangeMulti) return;
    if (checked) {
      onChangeMulti([...selectedValues, val]);
    } else {
      onChangeMulti(selectedValues.filter((item) => item !== val));
    }
  };

  return (
    <fieldset className="field border-0 p-0 m-0">
      <legend className="field-label mb-2">
        {label}
        {required && <span className="required">*</span>}
      </legend>

      <div className="choice-list">
        {options.map((opt) => {
          const checked =
            mode === "radio"
              ? selectedValue === opt.value
              : selectedValues.includes(opt.value);
          return (
            <label
              key={opt.value}
              className={`choice-row rounded-lg border px-3 py-2.5 transition ${
                checked ? "border-primary bg-primary/5" : "border-border bg-card"
              } ${disabled ? "opacity-60" : "cursor-pointer hover:border-primary/50"}`}
            >
              <input
                type={mode}
                name={groupName}
                value={opt.value}
                checked={checked}
                disabled={disabled}
                onChange={(e) => {
                  if (mode === "radio") {
                    onChangeSingle?.(opt.value);
                  } else {
                    toggleMulti(opt.value, e.target.checked);
                  }
                }}
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>

      {error && <span className="field-error">{error}</span>}
    </fieldset>
  );
}
