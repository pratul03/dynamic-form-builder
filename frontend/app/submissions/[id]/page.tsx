"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Calendar, CheckCircle2, ExternalLink, Printer, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SubmissionDetailSkeleton } from "@/components/form/LoadingSkeletons";
import { useAuth, useLanguage, localized } from "@/components/app-providers";
import { apiClient, ApiRequestError } from "@/lib/api";
import type { QuestionDto, SubmissionDto } from "@/types/form";

function formatDisplayDate(raw: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const [y, m, d] = raw.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(y, m - 1, d)
  );
}

function AnswerValue({
  question,
  raw,
  language,
}: {
  question: QuestionDto;
  raw: unknown;
  language: "EN" | "BN";
}) {
  const isEmpty =
    raw === null ||
    raw === undefined ||
    raw === "" ||
    (Array.isArray(raw) && raw.length === 0);

  if (isEmpty) {
    return <span className="text-xs italic text-muted-foreground">Not answered</span>;
  }

  if (question.fieldType === "CHECKBOX" && Array.isArray(raw)) {
    return (
      <div className="flex flex-wrap gap-2">
        {raw.map((item) => {
          const option = question.options.find((o) => o.value === item);
          const label = option ? localized(option.labelEn, option.labelHi, language) : String(item);
          return (
            <span
              key={String(item)}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
            >
              <CheckCircle2 size={12} />
              {label}
            </span>
          );
        })}
      </div>
    );
  }

  if (question.fieldType === "DROPDOWN" || question.fieldType === "RADIO") {
    const option = question.options.find((o) => o.value === String(raw));
    const label = option ? localized(option.labelEn, option.labelHi, language) : String(raw);
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs">
        <CheckCircle2 size={13} className="text-primary" />
        {label}
      </span>
    );
  }

  if (question.fieldType === "DATE") {
    return (
      <div className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
        <Calendar size={14} className="text-muted-foreground" />
        {formatDisplayDate(String(raw))}
      </div>
    );
  }

  if (question.fieldType === "NUMBER") {
    const formatted =
      typeof raw === "number" ? new Intl.NumberFormat().format(raw) : String(raw);
    return (
      <div className="flex items-baseline gap-2">
        <span
          className={`text-base font-semibold ${
            question.calculationMode === "AUTO" ? "text-primary" : "text-foreground"
          }`}
        >
          {formatted}
        </span>
        {question.unit && (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
            {question.unit}
          </span>
        )}
      </div>
    );
  }

  if (question.fieldType === "TEXTAREA") {
    return (
      <p className="whitespace-pre-wrap rounded-lg border bg-card p-3 text-sm leading-relaxed text-foreground">
        {String(raw)}
      </p>
    );
  }

  return (
    <div className="flex items-baseline gap-2 text-sm font-medium text-foreground">
      <span>{String(raw)}</span>
      {question.unit && (
        <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
          {question.unit}
        </span>
      )}
    </div>
  );
}

export default function SubmissionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { hydrated } = useAuth();
  const { language } = useLanguage();

  const { data, isLoading, error } = useQuery<SubmissionDto, ApiRequestError>({
    queryKey: ["submission", params.id],
    queryFn: () => apiClient.submission(params.id),
    enabled: hydrated && Boolean(params.id),
  });

  if (!hydrated) {
    return (
      <SubmissionDetailSkeleton loading={true}>
        <div />
      </SubmissionDetailSkeleton>
    );
  }

  if (error) {
    if (error.status === 401 || error.status === 403) {
      return (
        <div className="surface empty-state">
          <h2>Sign in to view this response</h2>
          <p>This submission belongs to a specific user account.</p>
          <Button onClick={() => router.push("/login")} style={{ marginTop: 18 }}>
            Sign in
          </Button>
        </div>
      );
    }
    return (
      <div className="alert-box" role="alert">
        {error.message}
      </div>
    );
  }

  const totalQuestions =
    data?.form.sections.reduce((acc, s) => acc + s.questions.length, 0) ?? 0;

  return (
    <SubmissionDetailSkeleton loading={isLoading}>
      {!data ? null : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              className="nav-link"
              href="/submissions"
              style={{ width: "fit-content", paddingLeft: 0 }}
            >
              <ArrowLeft size={14} />
              All submissions
            </Link>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push(`/f/${data.form.formGroupId || data.formId}`)}
              >
                <ExternalLink size={14} />
                Open Form
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer size={14} />
                Print
              </Button>
            </div>
          </div>

          {/* Header Summary Card */}
          <div className="surface p-6 md:p-7">
            <div className="page-eyebrow">
              Submission Record · Form Version {data.formVersion}
            </div>
            <h1 className="page-title mt-2">
              {localized(data.form.title, data.form.titleHi, language)}
            </h1>
            {localized(data.form.description, data.form.descriptionHi, language) && (
              <p className="page-description mt-1">
                {localized(data.form.description, data.form.descriptionHi, language)}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t pt-4 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1 font-medium">
                <User size={13} className="text-primary" />
                {data.submittedBy}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1 text-muted-foreground">
                <Calendar size={13} />
                {new Date(data.submittedAt).toLocaleString()}
              </span>
              <span className="status-badge is-active">
                {data.answers.length} / {totalQuestions} answered
              </span>
            </div>
          </div>

          {/* Sections & Structured Q&A Grid */}
          <div className="space-y-5">
            {data.form.sections
              .slice()
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((section, sIdx) => (
                <section
                  className="surface overflow-hidden"
                  key={section.id || section.title}
                >
                  <div className="border-b bg-muted/30 px-6 py-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                        {sIdx + 1}
                      </span>
                      <h2 className="text-base font-semibold">
                        {localized(section.title, section.titleHi, language)}
                      </h2>
                    </div>
                    {localized(section.description, section.descriptionHi, language) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {localized(section.description, section.descriptionHi, language)}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 p-6 md:grid-cols-2">
                    {section.questions
                      .slice()
                      .sort((a, b) => a.displayOrder - b.displayOrder)
                      .map((question) => {
                        const answer = data.answers.find(
                          (a) => a.accessKey === question.accessKey
                        );
                        const isFullWidth =
                          question.fieldType === "TEXTAREA" ||
                          question.fieldType === "CHECKBOX";

                        return (
                          <div
                            key={question.id || question.accessKey}
                            className={`rounded-xl border bg-background/50 p-4 ${
                              isFullWidth ? "md:col-span-2" : ""
                            }`}
                          >
                            <div className="mb-2.5 flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-muted-foreground">
                                  {localized(question.label, question.labelHi, language)}
                                </span>
                                {question.isRequired && (
                                  <span className="text-xs font-bold text-destructive">*</span>
                                )}
                                {question.calculationMode === "AUTO" && (
                                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                    <Sparkles size={10} />
                                    AUTO
                                  </span>
                                )}
                                {!question.isActive && (
                                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                    Inactive in snapshot
                                  </span>
                                )}
                              </div>
                              <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {question.accessKey}
                              </code>
                            </div>

                            <AnswerValue
                              question={question}
                              raw={answer?.value}
                              language={language}
                            />
                          </div>
                        );
                      })}
                  </div>
                </section>
              ))}
          </div>
        </div>
      )}
    </SubmissionDetailSkeleton>
  );
}
