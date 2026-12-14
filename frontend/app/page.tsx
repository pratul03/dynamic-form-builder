"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileQuestion, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormInput } from "@/components/form/FormInput";
import { FormSelect } from "@/components/form/FormSelect";
import { FormChoiceGroup } from "@/components/form/FormChoiceGroup";
import { FormDatePicker } from "@/components/form/FormDatePicker";
import { useAuth, useLanguage, localized } from "@/components/app-providers";
import { apiClient, ApiRequestError } from "@/lib/api";
import { evaluateFormula } from "@/lib/formula";
import { sanitizeText } from "@/lib/sanitize";
import type { FormDto, QuestionDto } from "@/types/form";

function DynamicQuestionField({
  question,
  value,
  onChange,
  error,
  language,
}: {
  question: QuestionDto;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  language: "EN" | "HI";
}) {
  const label = localized(question.label, question.labelHi, language);
  const placeholder = localized(question.placeholder, question.placeholderHi, language);
  const disabled = !question.isEditable || question.calculationMode === "AUTO";
  const isAuto = question.calculationMode === "AUTO";

  const activeOptions = (question.options || [])
    .filter((o) => o.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((o) => ({
      value: o.value,
      label: localized(o.labelEn, o.labelHi, language),
    }));

  if (question.fieldType === "DROPDOWN") {
    return (
      <FormSelect
        label={label}
        name={question.accessKey}
        value={String(value ?? "")}
        options={activeOptions}
        onChange={(v) => onChange(v)}
        required={question.isRequired}
        disabled={disabled}
        error={error}
      />
    );
  }

  if (question.fieldType === "RADIO") {
    return (
      <FormChoiceGroup
        mode="radio"
        label={label}
        name={question.accessKey}
        options={activeOptions}
        selectedValue={String(value ?? "")}
        onChangeSingle={(v) => onChange(v)}
        required={question.isRequired}
        disabled={disabled}
        error={error}
      />
    );
  }

  if (question.fieldType === "CHECKBOX") {
    return (
      <FormChoiceGroup
        mode="checkbox"
        label={label}
        name={question.accessKey}
        options={activeOptions}
        selectedValues={Array.isArray(value) ? (value as string[]) : []}
        onChangeMulti={(vals) => onChange(vals)}
        required={question.isRequired}
        disabled={disabled}
        error={error}
      />
    );
  }

  if (question.fieldType === "DATE") {
    return (
      <FormDatePicker
        label={label}
        name={question.accessKey}
        value={String(value ?? "")}
        onChange={(v) => onChange(v)}
        required={question.isRequired}
        disabled={disabled}
        error={error}
      />
    );
  }

  const inputType =
    question.fieldType === "TEXTAREA"
      ? "textarea"
      : question.fieldType === "NUMBER"
      ? "number"
      : "text";

  const displayValue =
    isAuto && typeof value === "number"
      ? String(Math.round(value * 100) / 100)
      : String(value ?? "");

  return (
    <FormInput
      label={label}
      name={question.accessKey}
      type={inputType}
      value={displayValue}
      onChange={(v) => {
        if (inputType === "number") {
          onChange(v !== "" ? Number(v) : "");
        } else {
          onChange(v);
        }
      }}
      placeholder={placeholder}
      unit={question.unit}
      required={question.isRequired}
      disabled={disabled}
      readOnly={isAuto}
      isAuto={isAuto}
      error={error}
    />
  );
}

export default function ActiveFormPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { language } = useLanguage();

  const [form, setForm] = useState<FormDto | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setFailure("");
    setMissing(false);
    try {
      const data = await apiClient.activeForm();
      setForm(data);
      const initial: Record<string, unknown> = {};
      data.sections?.forEach((s) =>
        s.questions?.forEach((q) => {
          if (q.defaultValue != null) initial[q.accessKey] = q.defaultValue;
        })
      );
      setValues(initial);
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 404) setMissing(true);
      else setFailure(e instanceof Error ? e.message : "Could not load form.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const questions = useMemo(
    () =>
      form?.sections.flatMap((s) =>
        s.questions.filter((q) => q.isActive).sort((a, b) => a.displayOrder - b.displayOrder)
      ) ?? [],
    [form]
  );

  const computed = useMemo(() => {
    const next = { ...values };
    const autos = questions.filter((q) => q.calculationMode === "AUTO");
    for (let pass = 0; pass < autos.length; pass++) {
      let changed = false;
      for (const q of autos) {
        if (!q.calculationExpression) continue;
        try {
          const result = evaluateFormula(q.calculationExpression, next);
          if (next[q.accessKey] !== result) {
            next[q.accessKey] = result;
            changed = true;
          }
        } catch {
          next[q.accessKey] = "";
        }
      }
      if (!changed) break;
    }
    return next;
  }, [values, questions]);

  const update = (key: string, value: unknown) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage("");
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    const invalid: Record<string, string> = {};
    for (const q of questions) {
      if (
        q.isRequired &&
        (computed[q.accessKey] === undefined ||
          computed[q.accessKey] === "" ||
          (Array.isArray(computed[q.accessKey]) &&
            (computed[q.accessKey] as unknown[]).length === 0))
      ) {
        invalid[q.accessKey] = "This field is required.";
      }
    }
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      return;
    }

    try {
      const answers = questions.map((q) => {
        const raw = computed[q.accessKey] ?? null;
        const clean =
          typeof raw === "string" && (q.fieldType === "TEXT" || q.fieldType === "TEXTAREA")
            ? sanitizeText(raw)
            : raw;
        return {
          accessKey: q.accessKey,
          value: clean as string | number | string[] | null,
        };
      });
      const result = await apiClient.submit(answers);
      router.push(`/submissions/${encodeURIComponent(result.id)}`);
    } catch (e) {
      if (e instanceof ApiRequestError) {
        setErrors(e.fieldErrors);
        setMessage(e.message);
      } else {
        setMessage("Submission failed.");
      }
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="empty-icon">
          <RefreshCw size={20} />
        </div>
        <p className="page-description">Loading the active form…</p>
      </div>
    );
  }

  if (missing) {
    return (
      <div className="surface empty-state">
        <div className="empty-icon">
          <FileQuestion size={22} />
        </div>
        <h2>No active form is currently published</h2>
        <p>There isn&apos;t a form accepting responses right now. Please check again later.</p>
        <Button variant="outline" onClick={load} style={{ marginTop: 20 }}>
          Refresh
        </Button>
      </div>
    );
  }

  if (failure) {
    return (
      <div className="surface empty-state">
        <div className="empty-icon">
          <FileQuestion size={22} />
        </div>
        <h2>Unable to load the active form</h2>
        <p>{failure}</p>
        <Button variant="outline" onClick={load} style={{ marginTop: 20 }}>
          Try again
        </Button>
      </div>
    );
  }

  if (!form) return null;

  const activeSections = form.sections
    .filter((s) => s.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const title = localized(form.title, form.titleHi, language);
  const description = localized(form.description, form.descriptionHi, language);

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Response form · Version {form.version}</div>
          <h1 className="page-title text-balance">{title}</h1>
          {description && <p className="page-description">{description}</p>}
        </div>
      </div>

      {message && (
        <div className="alert-box" role="alert" style={{ marginBottom: 18 }}>
          {message}
        </div>
      )}

      <form className="form-layout" onSubmit={submit}>
        <div className="form-main">
          {activeSections.map((section) => (
            <section className="surface form-section" key={section.id || section.title}>
              <h2 className="section-title">
                {localized(section.title, section.titleHi, language)}
              </h2>
              {localized(section.description, section.descriptionHi, language) && (
                <p className="section-description">
                  {localized(section.description, section.descriptionHi, language)}
                </p>
              )}
              <div className="field-grid">
                {section.questions
                  .filter((q) => q.isActive)
                  .sort((a, b) => a.displayOrder - b.displayOrder)
                  .map((q) => (
                    <DynamicQuestionField
                      key={q.id || q.accessKey}
                      question={q}
                      value={computed[q.accessKey]}
                      onChange={(v) => update(q.accessKey, v)}
                      error={errors[q.accessKey]}
                      language={language}
                    />
                  ))}
              </div>
            </section>
          ))}

          <div className="action-row">
            <span className="field-hint">
              Your responses are saved securely with this form version.
            </span>
            <Button type="submit">
              Submit response
              <ArrowRight size={15} data-icon="inline-end" />
            </Button>
          </div>
        </div>

        <aside className="surface form-aside">
          <div className="aside-label">Your progress</div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(
                    (Object.keys(values).filter(
                      (key) => values[key] !== "" && values[key] != null
                    ).length /
                      Math.max(1, questions.length)) *
                      100
                  )
                )}%`,
              }}
            />
          </div>
          <div className="aside-stat">
            {questions.length} questions · {activeSections.length} sections
          </div>
          <div className="aside-help">
            Fields marked <span className="required">*</span> are required. Sign in before
            submitting to keep your response linked to your account.
          </div>
        </aside>
      </form>

      {activeSections.length === 0 && (
        <div className="surface empty-state">
          <h2>This form has no active sections</h2>
        </div>
      )}
    </>
  );
}
