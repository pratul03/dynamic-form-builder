"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SubmissionDetailSkeleton } from "@/components/form/LoadingSkeletons";
import { useAuth, useLanguage, localized } from "@/components/app-providers";
import { apiClient, ApiRequestError } from "@/lib/api";
import type { QuestionDto, SubmissionDto } from "@/types/form";

function renderAnswer(question: QuestionDto, raw: unknown, language: "EN" | "HI") {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (Array.isArray(raw)) {
    if (!raw.length) return "—";
    return raw
      .map((item) => {
        const option = question.options.find((o) => o.value === item);
        return option ? localized(option.labelEn, option.labelHi, language) : String(item);
      })
      .join(", ");
  }
  const option = question.options.find((o) => o.value === String(raw));
  const display = option ? localized(option.labelEn, option.labelHi, language) : String(raw);
  return question.unit ? `${display} ${question.unit}` : display;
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

  return (
    <SubmissionDetailSkeleton loading={isLoading}>
      {!data ? null : (
        <>
          <div style={{ marginBottom: 18 }}>
            <Link className="nav-link" href="/submissions" style={{ width: "fit-content", paddingLeft: 0 }}>
              <ArrowLeft size={14} />
              All submissions
            </Link>
          </div>
          <div className="page-header">
            <div>
              <div className="page-eyebrow">
                Submission record · Form version {data.formVersion}
              </div>
              <h1 className="page-title">
                {localized(data.form.title, data.form.titleHi, language)}
              </h1>
              <p className="page-description">
                Submitted by {data.submittedBy} on {new Date(data.submittedAt).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="content-stack">
            {data.form.sections
              .slice()
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((section) => (
                <section className="surface form-section" key={section.id || section.title}>
                  <h2 className="section-title">
                    {localized(section.title, section.titleHi, language)}
                  </h2>
                  {localized(section.description, section.descriptionHi, language) && (
                    <p className="section-description">
                      {localized(section.description, section.descriptionHi, language)}
                    </p>
                  )}
                  <div>
                    {section.questions
                      .slice()
                      .sort((a, b) => a.displayOrder - b.displayOrder)
                      .map((question) => {
                        const answer = data.answers.find((a) => a.accessKey === question.accessKey);
                        return (
                          <div className="detail-answer" key={question.id || question.accessKey}>
                            <div className="field-label">
                              {localized(question.label, question.labelHi, language)}
                              {!question.isActive && (
                                <span className="status-badge" style={{ marginLeft: 8 }}>
                                  Inactive in snapshot
                                </span>
                              )}
                            </div>
                            <div className="detail-value">
                              {renderAnswer(question, answer?.value, language)}
                            </div>
                            <div className="detail-subtitle">Key: {question.accessKey}</div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              ))}
          </div>
        </>
      )}
    </SubmissionDetailSkeleton>
  );
}
