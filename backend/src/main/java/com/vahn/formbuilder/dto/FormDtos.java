package com.vahn.formbuilder.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class FormDtos {

    public record FormRequest(
            @NotBlank(message = "Form title is required") String title,
            String titleHi,
            String description,
            String descriptionHi,
            @NotEmpty(message = "Form must contain at least one section") @Valid List<SectionRequest> sections
    ) {}

    public record SectionRequest(
            @NotBlank(message = "Section title is required") String title,
            String titleHi,
            String description,
            String descriptionHi,
            Integer displayOrder,
            Boolean isActive,
            @NotEmpty(message = "Section must contain at least one question") @Valid List<QuestionRequest> questions
    ) {}

    public record QuestionRequest(
            @NotBlank(message = "accessKey is required") String accessKey,
            @NotBlank(message = "Question label is required") String label,
            String labelHi,
            String placeholder,
            String placeholderHi,
            String defaultValue,
            @NotBlank(message = "fieldType is required") String fieldType,
            String unit,
            Boolean isRequired,
            Boolean isEditable,
            Boolean isActive,
            String calculationMode,
            String calculationExpression,
            Integer displayOrder,
            @Valid List<OptionRequest> options
    ) {}

    public record OptionRequest(
            @NotBlank(message = "Option value is required") String value,
            @NotBlank(message = "Option English label is required") String labelEn,
            String labelHi,
            Integer displayOrder,
            Boolean isActive
    ) {}

    public record FormResponse(
            UUID id,
            UUID formGroupId,
            String title,
            String titleHi,
            String description,
            String descriptionHi,
            int version,
            boolean isActive,
            Instant createdAt,
            Instant updatedAt,
            List<SectionResponse> sections
    ) {}

    public record SectionResponse(
            UUID id,
            String title,
            String titleHi,
            String description,
            String descriptionHi,
            int displayOrder,
            boolean isActive,
            List<QuestionResponse> questions
    ) {}

    public record QuestionResponse(
            UUID id,
            String accessKey,
            String label,
            String labelHi,
            String placeholder,
            String placeholderHi,
            String defaultValue,
            String fieldType,
            String unit,
            boolean isRequired,
            boolean isEditable,
            boolean isActive,
            String calculationMode,
            String calculationExpression,
            int displayOrder,
            List<OptionResponse> options
    ) {}

    public record OptionResponse(
            UUID id,
            String value,
            String labelEn,
            String labelHi,
            int displayOrder,
            boolean isActive
    ) {}

    public record FormSummaryResponse(
            UUID id,
            UUID formGroupId,
            String title,
            String titleHi,
            int version,
            boolean isActive,
            int sectionCount,
            Instant createdAt,
            Instant updatedAt
    ) {}
}
