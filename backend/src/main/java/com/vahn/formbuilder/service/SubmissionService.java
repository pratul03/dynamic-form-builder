package com.vahn.formbuilder.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.DoubleNode;
import com.fasterxml.jackson.databind.node.TextNode;
import com.vahn.formbuilder.dto.SubmissionDtos.*;
import com.vahn.formbuilder.entity.*;
import com.vahn.formbuilder.exception.ResourceNotFoundException;
import com.vahn.formbuilder.exception.ValidationException;
import com.vahn.formbuilder.repository.FormRepository;
import com.vahn.formbuilder.repository.SubmissionRepository;
import com.vahn.formbuilder.repository.UserRepository;
import com.vahn.formbuilder.security.InputSanitizer;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class SubmissionService {

    private final FormRepository formRepository;
    private final SubmissionRepository submissionRepository;
    private final UserRepository userRepository;
    private final FormService formService;
    private final FormulaEvaluatorService formulaEvaluatorService;
    private final InputSanitizer inputSanitizer;
    private final ObjectMapper objectMapper;

    public SubmissionService(
            FormRepository formRepository,
            SubmissionRepository submissionRepository,
            UserRepository userRepository,
            FormService formService,
            FormulaEvaluatorService formulaEvaluatorService,
            InputSanitizer inputSanitizer,
            ObjectMapper objectMapper) {
        this.formRepository = formRepository;
        this.submissionRepository = submissionRepository;
        this.userRepository = userRepository;
        this.formService = formService;
        this.formulaEvaluatorService = formulaEvaluatorService;
        this.inputSanitizer = inputSanitizer;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public SubmissionResponse submit(SubmissionRequest request, String username) {
        Form activeForm = formRepository.findByActiveTrueAndDeletedAtIsNull()
                .orElseThrow(() -> new ResourceNotFoundException("No active form is currently published"));
        return submitAgainstForm(activeForm, request, username);
    }

    @Transactional
    public SubmissionResponse submitToForm(UUID formId, SubmissionRequest request, String username) {
        Form targetForm = formRepository.findFirstByFormGroupIdAndDeletedAtIsNullOrderByActiveDescVersionDesc(formId)
                .or(() -> formRepository.findByIdAndDeletedAtIsNull(formId))
                .orElseThrow(() -> new ResourceNotFoundException("Form not found: " + formId));
        if (!targetForm.isActive()) {
            throw new ValidationException("Cannot submit answers to an inactive form. Please submit against the active form.");
        }
        return submitAgainstForm(targetForm, request, username);
    }

    private SubmissionResponse submitAgainstForm(Form activeForm, SubmissionRequest request, String username) {

        List<Question> activeQuestions = activeForm.getSections().stream()
                .filter(s -> s.isActive() && s.getDeletedAt() == null)
                .flatMap(s -> s.getQuestions().stream())
                .filter(q -> q.isActive() && q.getDeletedAt() == null)
                .toList();

        Map<String, Question> activeByKey = activeQuestions.stream()
                .collect(Collectors.toMap(Question::getAccessKey, q -> q, (a, b) -> a, LinkedHashMap::new));

        Map<String, String> fieldErrors = new LinkedHashMap<>();
        Map<String, JsonNode> submittedByKey = new LinkedHashMap<>();

        for (AnswerInput input : request.answers()) {
            String key = input.accessKey().trim();
            if (submittedByKey.containsKey(key)) {
                fieldErrors.put(key, "Duplicate answer for accessKey '" + key + "'");
                continue;
            }
            if (!activeByKey.containsKey(key)) {
                fieldErrors.put(key, "Unknown or inactive question accessKey '" + key + "'");
                continue;
            }
            submittedByKey.put(key, input.value());
        }

        Map<String, JsonNode> finalValues = new LinkedHashMap<>();
        Map<String, Double> numericValues = new LinkedHashMap<>();

        // Validate MANUAL questions first
        for (Question q : activeQuestions) {
            if (q.getCalculationMode() == CalculationMode.AUTO) continue;

            String key = q.getAccessKey();
            JsonNode rawVal = submittedByKey.get(key);

            if (!q.isEditable()) {
                // Non-editable manual question uses defaultValue if present
                JsonNode defNode = q.getDefaultValue() != null
                        ? TextNode.valueOf(q.getDefaultValue())
                        : null;
                if (defNode != null) {
                    finalValues.put(key, defNode);
                    if (q.getFieldType() == FieldType.NUMBER) {
                        try {
                            numericValues.put(key, Double.parseDouble(q.getDefaultValue()));
                        } catch (NumberFormatException ignored) {}
                    }
                } else if (q.isRequired()) {
                    fieldErrors.put(key, "Required non-editable question has no default value");
                }
                continue;
            }

            boolean blank = isBlank(rawVal);
            if (q.isRequired() && blank) {
                fieldErrors.put(key, "This question is required");
                continue;
            }

            if (blank) {
                continue;
            }

            validateQuestionValue(q, rawVal, fieldErrors, numericValues);
            if (!fieldErrors.containsKey(key)) {
                JsonNode sanitized = (q.getFieldType() == FieldType.TEXT || q.getFieldType() == FieldType.TEXTAREA) && rawVal.isTextual()
                        ? TextNode.valueOf(inputSanitizer.sanitize(rawVal.asText()))
                        : rawVal;
                finalValues.put(key, sanitized);
            }
        }

        if (!fieldErrors.isEmpty()) {
            throw new ValidationException("Submission validation failed", fieldErrors);
        }

        // Compute AUTO questions in topological order
        List<Question> orderedAuto = formulaEvaluatorService.topologicalSortAutoQuestions(activeQuestions);
        for (Question autoQ : orderedAuto) {
            double computed = formulaEvaluatorService.evaluate(
                    autoQ.getAccessKey(),
                    autoQ.getCalculationExpression(),
                    numericValues
            );
            numericValues.put(autoQ.getAccessKey(), computed);
            finalValues.put(autoQ.getAccessKey(), DoubleNode.valueOf(computed));
        }

        User user = username != null ? userRepository.findByUsername(username).orElse(null) : null;
        Submission submission = new Submission();
        submission.setForm(activeForm);
        submission.setSubmittedBy(user);

        for (Question q : activeQuestions) {
            JsonNode val = finalValues.get(q.getAccessKey());
            if (val != null) {
                SubmissionAnswer answer = new SubmissionAnswer();
                answer.setSubmission(submission);
                answer.setQuestion(q);
                answer.setAccessKey(q.getAccessKey());
                answer.setAnswerValue(val);
                submission.getAnswers().add(answer);
            }
        }

        Submission saved = submissionRepository.save(submission);
        return toSubmissionResponse(saved);
    }

    @Transactional(readOnly = true)
    public Page<SubmissionSummaryResponse> listSubmissions(String username, boolean isAdmin, Pageable pageable) {
        Page<Submission> page;
        if (isAdmin) {
            page = submissionRepository.findAllByOrderBySubmittedAtDesc(pageable);
        } else {
            User user = userRepository.findByUsername(username)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found: " + username));
            page = submissionRepository.findBySubmittedByIdOrderBySubmittedAtDesc(user.getId(), pageable);
        }

        return page.map(s -> new SubmissionSummaryResponse(
                s.getId(),
                s.getForm().getId(),
                s.getForm().getTitle(),
                s.getForm().getVersion(),
                s.getSubmittedBy() != null ? s.getSubmittedBy().getUsername() : "anonymous",
                s.getSubmittedAt(),
                s.getAnswers().size()
        ));
    }

    @Transactional(readOnly = true)
    public SubmissionResponse getSubmission(UUID id, String username, boolean isAdmin) {
        Submission submission = submissionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Submission not found: " + id));
        if (!isAdmin && submission.getSubmittedBy() != null) {
            String owner = submission.getSubmittedBy().getUsername();
            if (!Objects.equals(owner, username)) {
                throw new AccessDeniedException("You do not have permission to view this submission");
            }
        }
        return toSubmissionResponse(submission);
    }

    private void validateQuestionValue(
            Question q,
            JsonNode val,
            Map<String, String> fieldErrors,
            Map<String, Double> numericValues) {
        String key = q.getAccessKey();

        Set<String> validOptionValues = q.getOptions().stream()
                .filter(o -> o.isActive() && o.getDeletedAt() == null)
                .map(QuestionOption::getOptionValue)
                .collect(Collectors.toSet());

        switch (q.getFieldType()) {
            case NUMBER -> {
                if (val.isNumber()) {
                    numericValues.put(key, val.asDouble());
                } else if (val.isTextual()) {
                    try {
                        double d = Double.parseDouble(val.asText().trim());
                        if (Double.isNaN(d) || Double.isInfinite(d)) {
                            fieldErrors.put(key, "Must be a finite number");
                        } else {
                            numericValues.put(key, d);
                        }
                    } catch (NumberFormatException ex) {
                        fieldErrors.put(key, "Must be a valid number");
                    }
                } else {
                    fieldErrors.put(key, "Must be a valid number");
                }
            }
            case DATE -> {
                if (!val.isTextual()) {
                    fieldErrors.put(key, "Date must be an ISO string (YYYY-MM-DD)");
                } else {
                    try {
                        LocalDate.parse(val.asText().trim());
                    } catch (Exception ex) {
                        fieldErrors.put(key, "Invalid date format; expected YYYY-MM-DD");
                    }
                }
            }
            case DROPDOWN, RADIO -> {
                if (!val.isTextual()) {
                    fieldErrors.put(key, "Selected option must be a string value");
                } else if (!validOptionValues.contains(val.asText())) {
                    fieldErrors.put(key, "Selected option '" + val.asText() + "' is not a valid option");
                }
            }
            case CHECKBOX -> {
                if (!val.isArray()) {
                    fieldErrors.put(key, "Checkbox answer must be an array of option values");
                } else {
                    for (JsonNode item : val) {
                        if (!item.isTextual() || !validOptionValues.contains(item.asText())) {
                            fieldErrors.put(key, "Invalid checkbox option '" + item.asText() + "'");
                            break;
                        }
                    }
                }
            }
            case TEXT, TEXTAREA -> {
                if (!val.isTextual() && !val.isNumber() && !val.isBoolean()) {
                    fieldErrors.put(key, "Text answer must be a scalar value");
                }
            }
        }
    }

    private boolean isBlank(JsonNode node) {
        if (node == null || node.isNull()) return true;
        if (node.isTextual()) return node.asText().trim().isEmpty();
        if (node.isArray()) return node.isEmpty();
        return false;
    }

    private SubmissionResponse toSubmissionResponse(Submission s) {
        // Always includeInactive = true so historical submissions retain deactivated questions/options
        var formDto = formService.toResponse(s.getForm(), true);
        List<SubmissionAnswerResponse> answerDtos = s.getAnswers().stream()
                .map(a -> new SubmissionAnswerResponse(a.getQuestion().getId(), a.getAccessKey(), a.getAnswerValue()))
                .toList();

        return new SubmissionResponse(
                s.getId(),
                s.getForm().getId(),
                s.getForm().getVersion(),
                s.getSubmittedBy() != null ? s.getSubmittedBy().getUsername() : "anonymous",
                s.getSubmittedAt(),
                formDto,
                answerDtos
        );
    }
}
