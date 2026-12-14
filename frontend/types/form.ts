export type FieldType = "TEXT" | "TEXTAREA" | "NUMBER" | "DROPDOWN" | "RADIO" | "CHECKBOX" | "DATE";
export type CalculationMode = "MANUAL" | "AUTO";
export interface OptionDto { id?: string; value: string; labelEn: string; labelHi: string; displayOrder: number; isActive: boolean }
export interface QuestionDto { id?: string; accessKey: string; label: string; labelHi?: string | null; placeholder?: string | null; placeholderHi?: string | null; defaultValue?: string | null; fieldType: FieldType; unit?: string | null; isRequired: boolean; isEditable: boolean; isActive: boolean; calculationMode: CalculationMode; calculationExpression?: string | null; displayOrder: number; options: OptionDto[] }
export interface SectionDto { id?: string; title: string; titleHi?: string | null; description?: string | null; descriptionHi?: string | null; displayOrder: number; isActive: boolean; questions: QuestionDto[] }
export interface FormDto { id: string; formGroupId?: string; title: string; titleHi?: string | null; description?: string | null; descriptionHi?: string | null; version: number; isActive: boolean; createdAt: string; updatedAt: string; sections: SectionDto[] }
export interface SubmissionAnswerDto { questionId: string; accessKey: string; value: unknown }
export interface SubmissionDto { id: string; formId: string; formVersion: number; submittedBy: string; submittedAt: string; form: FormDto; answers: SubmissionAnswerDto[] }
export interface FormSummaryDto { id: string; formGroupId?: string; title: string; version: number; isActive: boolean; createdAt: string; updatedAt: string }
export interface SubmissionSummaryDto { id: string; formTitle: string; formVersion: number; submittedBy: string; submittedAt: string; answerCount: number }
export interface PageDto<T> { content: T[]; totalPages: number; totalElements: number; number: number; size: number; first: boolean; last: boolean }
