package com.vahn.formbuilder.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class SubmissionDtos {

    public record SubmissionRequest(
            @NotNull(message = "answers list is required") @Valid List<AnswerInput> answers
    ) {}

    public record AnswerInput(
            @NotBlank(message = "accessKey is required") String accessKey,
            JsonNode value
    ) {}

    public record SubmissionResponse(
            UUID id,
            UUID formId,
            int formVersion,
            String submittedBy,
            Instant submittedAt,
            FormDtos.FormResponse form,
            List<SubmissionAnswerResponse> answers
    ) {}

    public record SubmissionAnswerResponse(
            UUID questionId,
            String accessKey,
            JsonNode value
    ) {}

    public record SubmissionSummaryResponse(
            UUID id,
            UUID formId,
            String formTitle,
            int formVersion,
            String submittedBy,
            Instant submittedAt,
            int answerCount
    ) {}
}
