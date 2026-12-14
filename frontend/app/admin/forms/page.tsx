"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronUp,
  FilePlus2,
  History,
  Languages,
  Link2,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/form/ConfirmDialog";
import { FormSelect } from "@/components/form/FormSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { useAuth } from "@/components/app-providers";
import { apiClient, ApiRequestError } from "@/lib/api";
import type {
  FieldType,
  FormDto,
  FormSummaryDto,
  OptionDto,
  PageDto,
  QuestionDto,
  SectionDto,
} from "@/types/form";

type EditorLang = "EN" | "BN";

const OPTION_FIELD_TYPES: FieldType[] = ["DROPDOWN", "RADIO", "CHECKBOX"];

const emptyOption = (index: number): OptionDto => ({
  value: `option${index + 1}`,
  labelEn: `Option ${index + 1}`,
  labelHi: "",
  displayOrder: index,
  isActive: true,
});

const emptyQuestion = (): QuestionDto => ({
  accessKey: `field${Date.now().toString(36).slice(-4)}`,
  label: "New question",
  labelHi: "",
  placeholder: "",
  placeholderHi: "",
  defaultValue: "",
  fieldType: "TEXT",
  unit: "",
  isRequired: false,
  isEditable: true,
  isActive: true,
  calculationMode: "MANUAL",
  calculationExpression: "",
  displayOrder: 0,
  options: [],
});

const emptySection = (): SectionDto => ({
  title: "New section",
  titleHi: "",
  description: "",
  descriptionHi: "",
  displayOrder: 0,
  isActive: true,
  questions: [emptyQuestion()],
});

const blankForm = (): Partial<FormDto> => ({
  title: "Untitled Form",
  titleHi: "",
  description: "",
  descriptionHi: "",
  sections: [
    {
      ...emptySection(),
      title: "General Information",
      questions: [
        { ...emptyQuestion(), accessKey: "fullName", label: "Full Name", isRequired: true },
        { ...emptyQuestion(), accessKey: "notes", label: "Notes", fieldType: "TEXTAREA" },
      ],
    },
  ],
});

const serialize = (form: FormDto | Partial<FormDto>) => ({
  ...form,
  sections: form.sections?.map((section, si) => ({
    ...section,
    displayOrder: si,
    questions: section.questions?.map((question, qi) => ({
      ...question,
      displayOrder: qi,
      options: question.options?.map((option, oi) => ({
        ...option,
        displayOrder: oi,
      })),
    })),
  })),
});

export default function FormManagerPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isAuthenticated, role, hydrated } = useAuth();

  const [current, setCurrent] = useState<Partial<FormDto> | null>(() => blankForm());
  const [selectedId, setSelectedId] = useState("");
  const [editorLang, setEditorLang] = useState<EditorLang>("EN");
  const [showVersions, setShowVersions] = useState(false);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [formsPage, setFormsPage] = useState(0);

  const {
    data: forms,
    refetch: refetchForms,
  } = useQuery<PageDto<FormSummaryDto>, ApiRequestError>({
    queryKey: ["adminForms", formsPage],
    queryFn: () => apiClient.forms(formsPage, 10),
    enabled: hydrated && isAuthenticated && role === "ADMIN",
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<FormDto> }) =>
      id ? apiClient.updateForm(id, payload) : apiClient.createForm(payload),
    onSuccess: (result) => {
      setSelectedId(result.id);
      setCurrent(result);
      setNotice(`Published as version ${result.version} (Active).`);
      toast.success("Form published!", `"${result.title}" is now live as v${result.version}.`);
      void queryClient.invalidateQueries({ queryKey: ["adminForms"] });
      void queryClient.invalidateQueries({ queryKey: ["activeForm"] });
    },
    onError: (e) => {
      if (e instanceof ApiRequestError) {
        setError(e.message);
        setFieldErrors(e.fieldErrors);
        toast.error("Failed to publish form", e.message);
      } else {
        setError("Unable to save form.");
        toast.error("Failed to publish form", "Unable to save form.");
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteForm(id),
    onSuccess: (_, id) => {
      if (selectedId === id) {
        setSelectedId("");
        setCurrent(null);
      }
      setNotice("Form version deleted.");
      toast.success("Form deleted", "Soft-deleted form version; existing submissions stay valid.");
      void queryClient.invalidateQueries({ queryKey: ["adminForms"] });
      void queryClient.invalidateQueries({ queryKey: ["activeForm"] });
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : "Unable to delete form.";
      setError(msg);
      toast.error("Delete failed", msg);
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => apiClient.publishForm(id),
    onSuccess: (result) => {
      setNotice(`Published "${result.title}" (v${result.version}) as the active form.`);
      toast.success("Form activated!", `"${result.title}" (v${result.version}) is now the active form.`);
      void queryClient.invalidateQueries({ queryKey: ["adminForms"] });
      void queryClient.invalidateQueries({ queryKey: ["activeForm"] });
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : "Unable to publish form.";
      setError(msg);
      toast.error("Publish failed", msg);
    },
  });

  const busy = saveMutation.isPending || deleteMutation.isPending || publishMutation.isPending;

  const copyShareLink = async (id: string) => {
    const url = `${window.location.origin}/f/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(`Copied public share link: ${url}`);
      toast.success("Share link copied!", url);
    } catch {
      setNotice(`Public share link: ${url}`);
      toast.success("Share link ready", url);
    }
  };

  const load = () => void refetchForms();

  const loadActiveIntoEditor = async () => {
    setError("");
    setFieldErrors({});
    try {
      const active = await apiClient.activeForm(true);
      setSelectedId(active.id);
      setCurrent(active);
      setNotice(`Loaded active form (v${active.version}) into editor.`);
      toast.success("Loaded active form", `${active.title} (v${active.version})`);
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 404) {
        setNotice("No active form is currently published.");
        toast.error("No active form", "Create a new form or publish a saved version.");
      } else {
        const msg = e instanceof Error ? e.message : "Unable to load active form.";
        setError(msg);
        toast.error("Load failed", msg);
      }
    }
  };

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [hydrated, isAuthenticated, router]);

  const loadFormIntoEditor = async (id: string) => {
    setError("");
    setFieldErrors({});
    try {
      const form = await apiClient.form(id);
      setSelectedId(id);
      setCurrent(form);
      setShowVersions(false);
      toast.success("Loaded form version", `${form.title} (v${form.version})`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unable to load form.";
      setError(msg);
      toast.error("Load failed", msg);
    }
  };

  const startNewForm = () => {
    setSelectedId("");
    setCurrent(blankForm());
    setNotice("");
    setError("");
    setFieldErrors({});
    setShowVersions(false);
    toast.success("New blank form ready", "Design sections & questions, then click Save & Publish.");
  };

  const patchForm = (key: keyof FormDto, value: unknown) =>
    setCurrent((v) => (v ? { ...v, [key]: value } : v));

  const patchSection = (si: number, key: keyof SectionDto, value: unknown) =>
    setCurrent((v) =>
      v
        ? {
            ...v,
            sections: v.sections?.map((s, i) => (i === si ? { ...s, [key]: value } : s)),
          }
        : v
    );

  const patchQuestion = (si: number, qi: number, key: keyof QuestionDto, value: unknown) =>
    setCurrent((v) =>
      v
        ? {
            ...v,
            sections: v.sections?.map((s, i) =>
              i === si
                ? {
                    ...s,
                    questions: s.questions.map((q, j) => {
                      if (j !== qi) return q;
                      const updated = { ...q, [key]: value };
                      if (
                        key === "fieldType" &&
                        OPTION_FIELD_TYPES.includes(value as FieldType) &&
                        updated.options.length === 0
                      ) {
                        updated.options = [emptyOption(0), emptyOption(1)];
                      }
                      return updated;
                    }),
                  }
                : s
            ),
          }
        : v
    );

  const patchOption = (si: number, qi: number, oi: number, key: keyof OptionDto, value: unknown) =>
    setCurrent((v) =>
      v
        ? {
            ...v,
            sections: v.sections?.map((s, i) =>
              i === si
                ? {
                    ...s,
                    questions: s.questions.map((q, j) =>
                      j === qi
                        ? {
                            ...q,
                            options: q.options.map((opt, k) =>
                              k === oi ? { ...opt, [key]: value } : opt
                            ),
                          }
                        : q
                    ),
                  }
                : s
            ),
          }
        : v
    );

  const moveSection = (index: number, direction: number) =>
    setCurrent((v) => {
      if (!v?.sections) return v;
      const sections = [...v.sections];
      const target = index + direction;
      if (target < 0 || target >= sections.length) return v;
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return { ...v, sections };
    });

  const moveQuestion = (si: number, qi: number, direction: number) =>
    setCurrent((v) => {
      if (!v?.sections) return v;
      const sections = [...v.sections];
      const questions = [...sections[si].questions];
      const target = qi + direction;
      if (target < 0 || target >= questions.length) return v;
      [questions[qi], questions[target]] = [questions[target], questions[qi]];
      sections[si] = { ...sections[si], questions };
      return { ...v, sections };
    });

  const allAccessKeys = useMemo(
    () => current?.sections?.flatMap((s) => s.questions.map((q) => q.accessKey)) ?? [],
    [current]
  );

  const missingBengaliOptionsCount = useMemo(() => {
    if (!current?.sections) return 0;
    let count = 0;
    for (const s of current.sections) {
      for (const q of s.questions) {
        if (OPTION_FIELD_TYPES.includes(q.fieldType)) {
          for (const opt of q.options) {
            if (!opt.labelHi?.trim()) count++;
          }
        }
      }
    }
    return count;
  }, [current]);

  const autoTranslateMissingBengali = async () => {
    if (!current) return;
    setTranslating(true);
    setError("");
    setNotice("");

    try {
      const jobs: Array<{ sourceText: string; apply: (translated: string) => void }> = [];

      const draft: Partial<FormDto> = JSON.parse(JSON.stringify(current));

      if (draft.title?.trim() && !draft.titleHi?.trim()) {
        jobs.push({ sourceText: draft.title, apply: (t) => (draft.titleHi = t) });
      }
      if (draft.description?.trim() && !draft.descriptionHi?.trim()) {
        jobs.push({ sourceText: draft.description, apply: (t) => (draft.descriptionHi = t) });
      }

      for (const sec of draft.sections || []) {
        if (sec.title?.trim() && !sec.titleHi?.trim()) {
          jobs.push({ sourceText: sec.title, apply: (t) => (sec.titleHi = t) });
        }
        if (sec.description?.trim() && !sec.descriptionHi?.trim()) {
          jobs.push({ sourceText: sec.description, apply: (t) => (sec.descriptionHi = t) });
        }
        for (const q of sec.questions) {
          if (q.label?.trim() && !q.labelHi?.trim()) {
            jobs.push({ sourceText: q.label, apply: (t) => (q.labelHi = t) });
          }
          if (q.placeholder?.trim() && !q.placeholderHi?.trim()) {
            jobs.push({ sourceText: q.placeholder, apply: (t) => (q.placeholderHi = t) });
          }
          for (const opt of q.options) {
            if (opt.labelEn?.trim() && !opt.labelHi?.trim()) {
              jobs.push({ sourceText: opt.labelEn, apply: (t) => (opt.labelHi = t) });
            }
          }
        }
      }

      if (jobs.length === 0) {
        setNotice("All Bengali fields are already filled.");
        setEditorLang("BN");
        return;
      }

      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texts: jobs.map((j) => j.sourceText),
          source: "en",
          target: "bn",
        }),
      });

      if (!res.ok) throw new Error("Translation service unavailable.");
      const data = (await res.json()) as { translations: string[] };

      let filled = 0;
      data.translations.forEach((translated, idx) => {
        if (translated) {
          jobs[idx].apply(translated);
          filled++;
        }
      });

      setCurrent(draft);
      setEditorLang("BN");
      if (filled > 0) {
        setNotice(`Auto-translated ${filled} field(s) to Bengali. Review and tweak as needed.`);
        toast.success("Translated to Bengali!", `${filled} field(s) auto-translated.`);
      } else {
        setNotice("Could not reach translation service; please enter Bengali labels manually.");
        toast.error("Translation unavailable", "Please enter Bengali labels manually.");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Auto-translation failed.";
      setError(msg);
      toast.error("Translation failed", msg);
    } finally {
      setTranslating(false);
    }
  };

  const saveForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!current) return;

    const invalidKeys = allAccessKeys.filter((k) => !/^[A-Za-z0-9]+$/.test(k));
    const duplicateKeys = allAccessKeys.filter((k, idx) => allAccessKeys.indexOf(k) !== idx);

    if (invalidKeys.length || duplicateKeys.length) {
      setError("Access keys must be non-blank, alphanumeric only (A-Z, a-z, 0-9), and unique across the form.");
      return;
    }

    setError("");
    setFieldErrors({});
    setNotice("");

    const payload = serialize(current);
    saveMutation.mutate({ id: selectedId, payload });
  };

  const confirmDeleteVersion = () => {
    if (!deleteTargetId) return;
    const id = deleteTargetId;
    setDeleteTargetId(null);
    setError("");
    deleteMutation.mutate(id);
  };

  if (!hydrated) {
    return (
      <div className="loading-state">
        <div className="empty-icon">
          <RefreshCw size={20} />
        </div>
        <p className="page-description">Checking session…</p>
      </div>
    );
  }

  if (!isAuthenticated || role === "USER") {
    return (
      <div className="surface empty-state access-denied">
        <div className="empty-icon">
          <ShieldAlert size={22} />
        </div>
        <h2>Administrator access required</h2>
        <p>Sign in with an administrator account to create, edit, and publish forms.</p>
        <Button onClick={() => router.push("/login")} style={{ marginTop: 18 }}>
          Sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="page-eyebrow">Administrator Workspace</div>
          <h1 className="page-title">Form Builder</h1>
          <p className="page-description">
            Design sections, questions, bilingual options, and auto-calculated formulas. Publishing creates a new immutable version.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadActiveIntoEditor()}
          >
            Edit Active Form
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowVersions((v) => !v)}
          >
            <History size={15} />
            Versions ({forms?.totalElements ?? 0})
          </Button>
          <Button type="button" variant="outline" onClick={startNewForm}>
            <Plus size={15} />
            New Form
          </Button>
          <Button type="button" variant="outline" onClick={() => void load()}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Collapsible Version History Drawer */}
      {showVersions && (
        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-3.5">
            <h2 className="text-sm font-semibold">Saved Form Versions</h2>
            <Button size="sm" variant="ghost" onClick={() => setShowVersions(false)}>
              Hide
            </Button>
          </div>
          {!forms?.content.length ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No forms saved yet.</div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Version</th>
                      <th>Status</th>
                      <th>Updated</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forms.content.map((form) => (
                      <tr key={form.id}>
                        <td className="font-medium">{form.title}</td>
                        <td>v{form.version}</td>
                        <td>
                          <span className={`status-badge ${form.isActive ? "is-active" : ""}`}>
                            {form.isActive ? "Active" : "Historical"}
                          </span>
                        </td>
                        <td className="table-muted">
                          {new Date(form.updatedAt).toLocaleString()}
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-2">
                            {!form.isActive && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => publishMutation.mutate(form.id)}
                              >
                                Publish
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void copyShareLink(form.formGroupId || form.id)}
                            >
                              <Link2 size={13} />
                              Share Link
                            </Button>
                            <Button
                              size="sm"
                              variant={selectedId === form.id ? "default" : "outline"}
                              onClick={() => void loadFormIntoEditor(form.id)}
                            >
                              {selectedId === form.id ? "Editing" : "Load into Editor"}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete ${form.title}`}
                              onClick={() => setDeleteTargetId(form.id)}
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <span>
                  Page {forms.number + 1} of {Math.max(1, forms.totalPages)} ({forms.totalElements} total)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={forms.first}
                  onClick={() => setFormsPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={forms.last}
                  onClick={() => setFormsPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {notice && (
        <div className="success-box" role="status">
          {notice}
        </div>
      )}

      {error && (
        <div className="alert-box" role="alert">
          <div className="font-semibold">{error}</div>
          {Object.keys(fieldErrors).length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs">
              {Object.entries(fieldErrors).map(([k, msg]) => (
                <li key={k}>
                  <code>{k}</code>: {msg}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!current ? (
        <div className="surface empty-state">
          <div className="empty-icon">
            <FilePlus2 size={22} />
          </div>
          <h2>No active form loaded</h2>
          <p>Create a new form or open an existing version from the Versions panel.</p>
          <Button onClick={startNewForm} className="mt-4">
            <Plus size={15} /> Create New Form
          </Button>
        </div>
      ) : (
        <form onSubmit={saveForm} className="space-y-6">
          {/* Sticky i18n & Publish Toolbar */}
          <div className="surface sticky top-[78px] z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-lg border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setEditorLang("EN")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    editorLang === "EN"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Languages size={14} />
                  English (EN)
                </button>
                <button
                  type="button"
                  onClick={() => setEditorLang("BN")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    editorLang === "BN"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  বাংলা (BN)
                  {missingBengaliOptionsCount > 0 && (
                    <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700">
                      {missingBengaliOptionsCount} missing
                    </span>
                  )}
                </button>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={translating}
                onClick={() => void autoTranslateMissingBengali()}
              >
                <Sparkles size={14} />
                {translating ? "Translating…" : "Auto-translate to বাংলা"}
              </Button>
            </div>

            <div className="flex items-center gap-3">
              {selectedId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyShareLink(current.formGroupId || selectedId)}
                >
                  <Link2 size={14} />
                  Copy Share Link
                </Button>
              )}
              <span className="text-xs text-muted-foreground">
                {selectedId && current.version
                  ? `Editing v${current.version} → publishes next version`
                  : "New Form → publishes v1"}
              </span>
              <Button type="submit" disabled={busy}>
                <Save size={15} />
                {busy ? "Publishing…" : "Save & Publish"}
              </Button>
            </div>
          </div>

          {/* Form Metadata Card */}
          <section className="surface p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Form Details ({editorLang === "EN" ? "English" : "বাংলা"})
              </h2>
              <span className="text-xs text-muted-foreground">
                {editorLang === "BN"
                  ? "Optional for form/section/question (falls back to English)"
                  : "Primary language"}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {editorLang === "EN" ? (
                <>
                  <div className="editor-control">
                    <label>Form Title *</label>
                    <input
                      required
                      value={current.title || ""}
                      onChange={(e) => patchForm("title", e.target.value)}
                      placeholder="e.g. Health & Lifestyle Assessment"
                    />
                  </div>
                  <div className="editor-control">
                    <label>Form Description</label>
                    <input
                      value={current.description || ""}
                      onChange={(e) => patchForm("description", e.target.value)}
                      placeholder="Brief instructions shown at the top of the form"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="editor-control">
                    <label>Form Title (বাংলা)</label>
                    <input
                      value={current.titleHi || ""}
                      onChange={(e) => patchForm("titleHi", e.target.value)}
                      placeholder={current.title || "Bengali form title"}
                    />
                    <span className="field-hint">EN: {current.title || "—"}</span>
                  </div>
                  <div className="editor-control">
                    <label>Form Description (বাংলা)</label>
                    <input
                      value={current.descriptionHi || ""}
                      onChange={(e) => patchForm("descriptionHi", e.target.value)}
                      placeholder={current.description || "Bengali form description"}
                    />
                    <span className="field-hint">EN: {current.description || "—"}</span>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Sections */}
          {(current.sections || []).map((section, si) => (
            <section
              key={section.id || si}
              className={`surface overflow-hidden ${!section.isActive ? "opacity-75" : ""}`}
            >
              {/* Section Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-6 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                    S{si + 1}
                  </span>
                  <div>
                    <div className="text-sm font-semibold">
                      {editorLang === "BN" && section.titleHi ? section.titleHi : section.title || "Untitled Section"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {section.questions.length} question{section.questions.length === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label className="toggle-line mr-2">
                    <input
                      type="checkbox"
                      checked={section.isActive}
                      onChange={(e) => patchSection(si, "isActive", e.target.checked)}
                    />
                    Active
                  </label>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Move section up"
                    onClick={() => moveSection(si, -1)}
                  >
                    <ChevronUp size={15} />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Move section down"
                    onClick={() => moveSection(si, 1)}
                  >
                    <ChevronDown size={15} />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remove section"
                    onClick={() =>
                      setCurrent((v) =>
                        v ? { ...v, sections: v.sections?.filter((_, i) => i !== si) } : v
                      )
                    }
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>

              <div className="space-y-5 p-6">
                {/* Section Fields */}
                <div className="grid gap-4 md:grid-cols-2">
                  {editorLang === "EN" ? (
                    <>
                      <div className="editor-control">
                        <label>Section Title *</label>
                        <input
                          required
                          value={section.title}
                          onChange={(e) => patchSection(si, "title", e.target.value)}
                        />
                      </div>
                      <div className="editor-control">
                        <label>Section Description</label>
                        <input
                          value={section.description || ""}
                          onChange={(e) => patchSection(si, "description", e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="editor-control">
                        <label>Section Title (বাংলা)</label>
                        <input
                          value={section.titleHi || ""}
                          onChange={(e) => patchSection(si, "titleHi", e.target.value)}
                          placeholder={section.title}
                        />
                        <span className="field-hint">EN: {section.title}</span>
                      </div>
                      <div className="editor-control">
                        <label>Section Description (বাংলা)</label>
                        <input
                          value={section.descriptionHi || ""}
                          onChange={(e) => patchSection(si, "descriptionHi", e.target.value)}
                          placeholder={section.description || ""}
                        />
                        <span className="field-hint">EN: {section.description || "—"}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Questions List */}
                <div className="space-y-4">
                  {section.questions.map((question, qi) => {
                    const keyValid = /^[A-Za-z0-9]+$/.test(question.accessKey);
                    const keyUnique =
                      allAccessKeys.filter((k) => k === question.accessKey).length === 1;
                    const needsOptions = OPTION_FIELD_TYPES.includes(question.fieldType);

                    return (
                      <div
                        key={question.id || qi}
                        className={`rounded-xl border bg-background/40 p-4 ${
                          !question.isActive ? "opacity-65" : ""
                        }`}
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold">
                              Q{qi + 1}
                            </span>
                            <code className="text-xs text-muted-foreground">
                              {question.accessKey || "noKey"}
                            </code>
                            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                              {question.fieldType}
                            </span>
                            {question.calculationMode === "AUTO" && (
                              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                AUTO
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Move question up"
                              onClick={() => moveQuestion(si, qi, -1)}
                            >
                              <ChevronUp size={14} />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Move question down"
                              onClick={() => moveQuestion(si, qi, 1)}
                            >
                              <ChevronDown size={14} />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Remove question"
                              onClick={() =>
                                patchSection(
                                  si,
                                  "questions",
                                  section.questions.filter((_, i) => i !== qi)
                                )
                              }
                            >
                              <Trash2 size={13} />
                            </Button>
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-3">
                          {/* Label */}
                          {editorLang === "EN" ? (
                            <div className="editor-control">
                              <label>Question Label *</label>
                              <input
                                required
                                value={question.label}
                                onChange={(e) => patchQuestion(si, qi, "label", e.target.value)}
                              />
                            </div>
                          ) : (
                            <div className="editor-control">
                              <label>Question Label (বাংলা)</label>
                              <input
                                value={question.labelHi || ""}
                                onChange={(e) => patchQuestion(si, qi, "labelHi", e.target.value)}
                                placeholder={question.label}
                              />
                              <span className="field-hint">EN: {question.label}</span>
                            </div>
                          )}

                          {/* Access Key */}
                          <div className="editor-control">
                            <label>Access Key (alphanumeric) *</label>
                            <input
                              required
                              value={question.accessKey}
                              onChange={(e) =>
                                patchQuestion(
                                  si,
                                  qi,
                                  "accessKey",
                                  e.target.value.replace(/[^A-Za-z0-9]/g, "")
                                )
                              }
                            />
                            {(!keyValid || !keyUnique) && (
                              <span className="error-note">
                                {!keyValid
                                  ? "Must be alphanumeric"
                                  : "Duplicate accessKey in form"}
                              </span>
                            )}
                          </div>

                          {/* Field Type */}
                          <FormSelect
                            compact
                            label="Field Type"
                            value={question.fieldType}
                            onChange={(val) => patchQuestion(si, qi, "fieldType", val)}
                            options={[
                              { value: "TEXT", label: "Short Text", description: "Single-line input" },
                              { value: "TEXTAREA", label: "Paragraph", description: "Multi-line text" },
                              { value: "NUMBER", label: "Number", description: "Numeric / formula input" },
                              { value: "DROPDOWN", label: "Dropdown", description: "Single-select menu" },
                              { value: "RADIO", label: "Multiple Choice", description: "Radio buttons" },
                              { value: "CHECKBOX", label: "Checkboxes", description: "Multi-select options" },
                              { value: "DATE", label: "Date", description: "Calendar date picker" },
                            ]}
                          />

                          {/* Placeholder */}
                          {editorLang === "EN" ? (
                            <div className="editor-control">
                              <label>Placeholder</label>
                              <input
                                value={question.placeholder || ""}
                                onChange={(e) =>
                                  patchQuestion(si, qi, "placeholder", e.target.value)
                                }
                              />
                            </div>
                          ) : (
                            <div className="editor-control">
                              <label>Placeholder (বাংলা)</label>
                              <input
                                value={question.placeholderHi || ""}
                                onChange={(e) =>
                                  patchQuestion(si, qi, "placeholderHi", e.target.value)
                                }
                                placeholder={question.placeholder || ""}
                              />
                            </div>
                          )}

                          {/* Unit & Default Value */}
                          <div className="editor-control">
                            <label>Unit / Suffix (e.g. KG, %)</label>
                            <input
                              value={question.unit || ""}
                              onChange={(e) => patchQuestion(si, qi, "unit", e.target.value)}
                            />
                          </div>

                          <div className="editor-control">
                            <label>Default Value</label>
                            <input
                              value={question.defaultValue || ""}
                              onChange={(e) =>
                                patchQuestion(si, qi, "defaultValue", e.target.value)
                              }
                              placeholder="Used when non-editable"
                            />
                          </div>

                          {/* Calculation Mode */}
                          <FormSelect
                            compact
                            label="Calculation Mode"
                            value={question.calculationMode}
                            onChange={(val) => patchQuestion(si, qi, "calculationMode", val)}
                            options={[
                              { value: "MANUAL", label: "Manual", description: "User enters value" },
                              { value: "AUTO", label: "Auto-Calculate", description: "Formula-driven" },
                            ]}
                          />

                          {question.calculationMode === "AUTO" && (
                            <div className="editor-control md:col-span-2">
                              <label>Formula Expression (use accessKeys)</label>
                              <input
                                value={question.calculationExpression || ""}
                                onChange={(e) =>
                                  patchQuestion(si, qi, "calculationExpression", e.target.value)
                                }
                                placeholder="e.g. weightKg / ((heightCm / 100) * (heightCm / 100))"
                              />
                              <div className="mt-1 flex flex-wrap gap-1">
                                {allAccessKeys
                                  .filter((k) => k && k !== question.accessKey)
                                  .map((k) => (
                                    <button
                                      key={k}
                                      type="button"
                                      onClick={() =>
                                        patchQuestion(
                                          si,
                                          qi,
                                          "calculationExpression",
                                          `${question.calculationExpression || ""}${
                                            question.calculationExpression ? " " : ""
                                          }${k}`
                                        )
                                      }
                                      className="rounded border bg-card px-1.5 py-0.5 text-[10px] hover:border-primary"
                                    >
                                      + {k}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Flags */}
                        <div className="mt-4 flex flex-wrap gap-5 border-t pt-3">
                          <label className="toggle-line">
                            <input
                              type="checkbox"
                              checked={question.isRequired}
                              onChange={(e) =>
                                patchQuestion(si, qi, "isRequired", e.target.checked)
                              }
                            />
                            Required
                          </label>
                          <label className="toggle-line">
                            <input
                              type="checkbox"
                              checked={question.isEditable}
                              onChange={(e) =>
                                patchQuestion(si, qi, "isEditable", e.target.checked)
                              }
                            />
                            Editable
                          </label>
                          <label className="toggle-line">
                            <input
                              type="checkbox"
                              checked={question.isActive}
                              onChange={(e) =>
                                patchQuestion(si, qi, "isActive", e.target.checked)
                              }
                            />
                            Active
                          </label>
                        </div>

                        {/* Visual Bilingual Options Editor */}
                        {needsOptions && (
                          <div className="mt-4 rounded-lg border bg-card p-3.5">
                            <div className="mb-2.5 flex items-center justify-between">
                              <span className="text-xs font-semibold">
                                Options ({editorLang === "EN" ? "English Labels" : "বাংলা Labels"})
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  patchQuestion(si, qi, "options", [
                                    ...question.options,
                                    emptyOption(question.options.length),
                                  ])
                                }
                              >
                                <Plus size={13} /> Add Option
                              </Button>
                            </div>

                            <div className="space-y-2">
                              {question.options.map((opt, oi) => (
                                <div
                                  key={opt.id || oi}
                                  className="grid items-center gap-2 md:grid-cols-[1fr_1.4fr_auto_auto]"
                                >
                                  <input
                                    required
                                    value={opt.value}
                                    onChange={(e) =>
                                      patchOption(si, qi, oi, "value", e.target.value)
                                    }
                                    placeholder="Value (e.g. male)"
                                    className="rounded-md border bg-background px-2.5 py-1.5 text-xs"
                                  />

                                  {editorLang === "EN" ? (
                                    <input
                                      required
                                      value={opt.labelEn}
                                      onChange={(e) =>
                                        patchOption(si, qi, oi, "labelEn", e.target.value)
                                      }
                                      placeholder="English label"
                                      className="rounded-md border bg-background px-2.5 py-1.5 text-xs"
                                    />
                                  ) : (
                                    <input
                                      value={opt.labelHi}
                                      onChange={(e) =>
                                        patchOption(si, qi, oi, "labelHi", e.target.value)
                                      }
                                      placeholder={`Bengali for "${opt.labelEn}"`}
                                      className={`rounded-md border bg-background px-2.5 py-1.5 text-xs ${
                                        !opt.labelHi?.trim() ? "border-amber-500" : ""
                                      }`}
                                    />
                                  )}

                                  <label className="toggle-line px-1">
                                    <input
                                      type="checkbox"
                                      checked={opt.isActive}
                                      onChange={(e) =>
                                        patchOption(si, qi, oi, "isActive", e.target.checked)
                                      }
                                    />
                                    Active
                                  </label>

                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    aria-label="Remove option"
                                    onClick={() =>
                                      patchQuestion(
                                        si,
                                        qi,
                                        "options",
                                        question.options.filter((_, idx) => idx !== oi)
                                      )
                                    }
                                  >
                                    <Trash2 size={13} />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    patchSection(si, "questions", [...section.questions, emptyQuestion()])
                  }
                >
                  <Plus size={14} /> Add Question
                </Button>
              </div>
            </section>
          ))}

          {/* Bottom Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setCurrent((v) =>
                  v ? { ...v, sections: [...(v.sections || []), emptySection()] } : v
                )
              }
            >
              <Plus size={15} /> Add Section
            </Button>
            <Button type="submit" disabled={busy}>
              <Save size={15} />
              {busy ? "Publishing…" : "Save & Publish Form"}
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={deleteTargetId !== null}
        title="Soft-delete form version?"
        description="Existing submissions attached to this version will remain intact and viewable."
        confirmLabel="Delete version"
        destructive
        onConfirm={() => void confirmDeleteVersion()}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
