"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ClipboardList, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SubmissionsTableSkeleton } from "@/components/form/LoadingSkeletons";
import { useAuth } from "@/components/app-providers";
import { apiClient, ApiRequestError } from "@/lib/api";
import type { PageDto, SubmissionSummaryDto } from "@/types/form";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value)
  );
}

export default function SubmissionsPage() {
  const router = useRouter();
  const { isAuthenticated, hydrated } = useAuth();
  const [page, setPage] = useState(0);

  const { data, isLoading, error, refetch } = useQuery<PageDto<SubmissionSummaryDto>, ApiRequestError>({
    queryKey: ["submissions", page],
    queryFn: () => apiClient.submissions(page, 20),
    enabled: hydrated && isAuthenticated,
  });

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Response archive</div>
          <h1 className="page-title">Submissions</h1>
          <p className="page-description">
            Browse submitted responses and inspect the exact form version used.
          </p>
        </div>
        <Button variant="outline" onClick={() => void refetch()}>
          <RefreshCw size={15} />
          Refresh
        </Button>
      </div>

      {!hydrated ? (
        <SubmissionsTableSkeleton loading={true}>
          <div />
        </SubmissionsTableSkeleton>
      ) : !isAuthenticated ? (
        <div className="surface empty-state">
          <div className="empty-icon">
            <ClipboardList size={21} />
          </div>
          <h2>Sign in to view submissions</h2>
          <p>Response history is available to authenticated users.</p>
          <Button onClick={() => router.push("/login")} style={{ marginTop: 18 }}>
            Sign in
          </Button>
        </div>
      ) : error ? (
        <div className="alert-box" role="alert">
          {error.message}
        </div>
      ) : (
        <SubmissionsTableSkeleton loading={isLoading}>
          {!data?.content.length ? (
            <div className="surface empty-state">
              <div className="empty-icon">
                <ClipboardList size={21} />
              </div>
              <h2>No submissions yet</h2>
              <p>Responses submitted to active forms will appear here.</p>
              <Button variant="outline" onClick={() => router.push("/")} style={{ marginTop: 18 }}>
                Open active form
              </Button>
            </div>
          ) : (
            <div className="surface list-card">
              <div className="summary-strip" style={{ padding: "17px 17px 0" }}>
                <span>
                  {data.totalElements} response{data.totalElements === 1 ? "" : "s"}
                </span>
                <span>
                  Page {data.number + 1} of {Math.max(1, data.totalPages)}
                </span>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Form</th>
                      <th>Submitted by</th>
                      <th>Submitted</th>
                      <th>Answers</th>
                      <th>Version</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.content.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <span className="table-primary">{row.formTitle}</span>
                        </td>
                        <td>{row.submittedBy}</td>
                        <td className="table-muted">{formatDate(row.submittedAt)}</td>
                        <td>{row.answerCount}</td>
                        <td>
                          <span className="status-badge">v{row.formVersion}</span>
                        </td>
                        <td>
                          <Link
                            className="nav-link"
                            href={`/submissions/${encodeURIComponent(row.id)}`}
                          >
                            <span>Details</span>
                            <ArrowRight size={14} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.first}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ArrowLeft size={14} />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.last}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ArrowRight size={14} />
                </Button>
              </div>
            </div>
          )}
        </SubmissionsTableSkeleton>
      )}
    </>
  );
}
