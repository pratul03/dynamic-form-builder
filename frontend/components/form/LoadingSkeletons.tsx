"use client";

import React from "react";
import { Skeleton } from "boneyard-js/react";

function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-[#e6edf2] ${className}`} />;
}

export function ActiveFormSkeleton({
  loading,
  children,
}: {
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <Skeleton
      name="active-form"
      loading={loading}
      animate="shimmer"
      fallback={
        <div className="space-y-6">
          <div className="space-y-3">
            <Bone className="h-3.5 w-40" />
            <Bone className="h-10 w-96 max-w-full" />
            <Bone className="h-4 w-[480px] max-w-full" />
          </div>
          <div className="form-layout">
            <div className="form-main">
              {[0, 1].map((idx) => (
                <div key={idx} className="surface form-section space-y-5">
                  <Bone className="h-5 w-48" />
                  <Bone className="h-3.5 w-72" />
                  <div className="field-grid">
                    {[0, 1, 2, 3].map((f) => (
                      <div key={f} className="space-y-2">
                        <Bone className="h-3.5 w-32" />
                        <Bone className="h-11 w-full" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="surface form-aside space-y-4">
              <Bone className="h-3 w-24" />
              <Bone className="h-2 w-full" />
              <Bone className="h-3.5 w-36" />
              <Bone className="h-12 w-full" />
            </div>
          </div>
        </div>
      }
    >
      {children}
    </Skeleton>
  );
}

export function SubmissionsTableSkeleton({
  loading,
  children,
}: {
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <Skeleton
      name="submissions-table"
      loading={loading}
      animate="shimmer"
      fallback={
        <div className="surface p-5 space-y-4">
          <div className="flex justify-between">
            <Bone className="h-4 w-28" />
            <Bone className="h-4 w-24" />
          </div>
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="grid grid-cols-5 gap-4 border-t pt-4">
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-20" />
              <Bone className="h-4 w-28" />
              <Bone className="h-4 w-12" />
              <Bone className="h-4 w-16" />
            </div>
          ))}
        </div>
      }
    >
      {children}
    </Skeleton>
  );
}

export function SubmissionDetailSkeleton({
  loading,
  children,
}: {
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <Skeleton
      name="submission-detail"
      loading={loading}
      animate="shimmer"
      fallback={
        <div className="space-y-5">
          <div className="space-y-2">
            <Bone className="h-3.5 w-36" />
            <Bone className="h-9 w-80 max-w-full" />
            <Bone className="h-4 w-60" />
          </div>
          <div className="surface p-6 space-y-4">
            <Bone className="h-5 w-44" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2 border-t pt-4">
                <Bone className="h-3.5 w-40" />
                <Bone className="h-5 w-64" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      {children}
    </Skeleton>
  );
}
