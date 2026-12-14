package com.vahn.formbuilder.service;

import com.vahn.formbuilder.dto.FormDtos.*;
import com.vahn.formbuilder.entity.*;
import com.vahn.formbuilder.exception.ResourceNotFoundException;
import com.vahn.formbuilder.exception.ValidationException;
import com.vahn.formbuilder.repository.FormRepository;
import com.vahn.formbuilder.repository.QuestionRepository;
import com.vahn.formbuilder.repository.SectionRepository;
import com.vahn.formbuilder.repository.UserRepository;
import com.vahn.formbuilder.security.InputSanitizer;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class FormService {

    private static final Pattern ALPHANUMERIC_PATTERN = Pattern.compile("^[a-zA-Z0-9]+$");

    private final FormRepository formRepository;
    private final SectionRepository sectionRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;
    private final FormulaEvaluatorService formulaEvaluatorService;
    private final InputSanitizer inputSanitizer;

    public FormService(
            FormRepository formRepository,
            SectionRepository sectionRepository,
            QuestionRepository questionRepository,
            UserRepository userRepository,
            FormulaEvaluatorService formulaEvaluatorService,
            InputSanitizer inputSanitizer) {
        this.formRepository = formRepository;
        this.sectionRepository = sectionRepository;
        this.questionRepository = questionRepository;
        this.userRepository = userRepository;
        this.formulaEvaluatorService = formulaEvaluatorService;
        this.inputSanitizer = inputSanitizer;
    }

    @Transactional
    public FormResponse createAndPublish(FormRequest request, String username) {
        validateFormRequest(request);
        return publishNewVersion(request, username, UUID.randomUUID(), 1);
    }

    @Transactional
    public FormResponse updateForm(UUID formId, FormRequest request, String username) {
        Form existing = formRepository.findByIdAndDeletedAtIsNull(formId)
                .orElseThrow(() -> new ResourceNotFoundException("Form not found: " + formId));
        validateFormRequest(request);
        UUID groupId = existing.getFormGroupId();
        int nextVersion = formRepository.findMaxVersionByFormGroupId(groupId) + 1;
        return publishNewVersion(request, username, groupId, nextVersion);
    }

    @Transactional(readOnly = true)
    public FormResponse getActiveForm(boolean includeInactive) {
        Form form = formRepository.findByActiveTrueAndDeletedAtIsNull()
                .orElseThrow(() -> new ResourceNotFoundException("No active form is currently published"));
        return toResponse(form, includeInactive);
    }

    @Transactional(readOnly = true)
    public FormResponse getPublicFormById(UUID id) {
        Form form = formRepository.findFirstByFormGroupIdAndDeletedAtIsNullOrderByActiveDescVersionDesc(id)
                .or(() -> formRepository.findByIdAndDeletedAtIsNull(id))
                .orElseThrow(() -> new ResourceNotFoundException("Form not found: " + id));
        return toResponse(form, false);
    }

    @Transactional
    public FormResponse publishExistingForm(UUID id) {
        Form target = formRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Form not found: " + id));
        if (!target.isActive()) {
            formRepository.findByActiveTrueAndDeletedAtIsNull().ifPresent(existing -> {
                existing.setActive(false);
                formRepository.saveAndFlush(existing);
            });
            target.setActive(true);
            target = formRepository.save(target);
        }
        return toResponse(target, true);
    }

    @Transactional(readOnly = true)
    public FormResponse getFormById(UUID id) {
        Form form = formRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Form not found: " + id));
        return toResponse(form, true);
    }

    @Transactional(readOnly = true)
    public Page<FormSummaryResponse> listForms(Pageable pageable) {
        return formRepository.findByDeletedAtIsNullOrderByVersionDesc(pageable)
                .map(f -> new FormSummaryResponse(
                        f.getId(),
                        f.getFormGroupId(),
                        f.getTitle(),
                        f.getTitleHi(),
                        f.getVersion(),
                        f.isActive(),
                        (int) f.getSections().stream().filter(s -> s.getDeletedAt() == null).count(),
                        f.getCreatedAt(),
                        f.getUpdatedAt()
                ));
    }

    @Transactional
    public void softDeleteForm(UUID id) {
        Form form = formRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Form not found: " + id));
        form.setActive(false);
        form.setDeletedAt(Instant.now());
        formRepository.save(form);
    }

    @Transactional
    public void deactivateSection(UUID formId, UUID sectionId) {
        Section section = sectionRepository.findByIdAndFormIdAndDeletedAtIsNull(sectionId, formId)
                .orElseThrow(() -> new ResourceNotFoundException("Section not found: " + sectionId));
        section.setActive(false);
        sectionRepository.save(section);
    }

    @Transactional
    public void deactivateQuestion(UUID formId, UUID questionId) {
        Question question = questionRepository.findByIdAndFormIdAndDeletedAtIsNull(questionId, formId)
                .orElseThrow(() -> new ResourceNotFoundException("Question not found: " + questionId));
        question.setActive(false);
        questionRepository.save(question);
    }

    private FormResponse publishNewVersion(FormRequest request, String username, UUID formGroupId, int nextVersion) {
        formRepository.findByActiveTrueAndDeletedAtIsNull().ifPresent(existing -> {
            existing.setActive(false);
            formRepository.saveAndFlush(existing);
        });

        User creator = username != null ? userRepository.findByUsername(username).orElse(null) : null;

        Form form = new Form();
        form.setFormGroupId(formGroupId);
        form.setTitle(sanitizeRequired(request.title()));
        form.setTitleHi(sanitizeOrNull(request.titleHi()));
        form.setDescription(sanitizeOrNull(request.description()));
        form.setDescriptionHi(sanitizeOrNull(request.descriptionHi()));
        form.setVersion(nextVersion);
        form.setActive(true);
        form.setCreatedBy(creator);

        int secOrder = 0;
        for (SectionRequest secReq : request.sections()) {
            Section section = new Section();
            section.setForm(form);
            section.setTitle(sanitizeRequired(secReq.title()));
            section.setTitleHi(sanitizeOrNull(secReq.titleHi()));
            section.setDescription(sanitizeOrNull(secReq.description()));
            section.setDescriptionHi(sanitizeOrNull(secReq.descriptionHi()));
            section.setDisplayOrder(secReq.displayOrder() != null ? secReq.displayOrder() : secOrder);
            section.setActive(secReq.isActive() == null || secReq.isActive());
            secOrder++;

            int qOrder = 0;
            for (QuestionRequest qReq : secReq.questions()) {
                Question question = new Question();
                question.setSection(section);
                question.setForm(form);
                question.setAccessKey(qReq.accessKey().trim());
                question.setLabel(sanitizeRequired(qReq.label()));
                question.setLabelHi(sanitizeOrNull(qReq.labelHi()));
                question.setPlaceholder(sanitizeOrNull(qReq.placeholder()));
                question.setPlaceholderHi(sanitizeOrNull(qReq.placeholderHi()));
                question.setDefaultValue(sanitizeOrNull(qReq.defaultValue()));
                question.setFieldType(FieldType.valueOf(qReq.fieldType().trim().toUpperCase()));
                question.setUnit(sanitizeOrNull(qReq.unit()));
                question.setRequired(Boolean.TRUE.equals(qReq.isRequired()));
                question.setEditable(qReq.isEditable() == null || qReq.isEditable());
                question.setActive(qReq.isActive() == null || qReq.isActive());
                CalculationMode mode = qReq.calculationMode() != null
                        ? CalculationMode.valueOf(qReq.calculationMode().trim().toUpperCase())
                        : CalculationMode.MANUAL;
                question.setCalculationMode(mode);
                question.setCalculationExpression(mode == CalculationMode.AUTO ? sanitizeOrNull(qReq.calculationExpression()) : null);
                question.setDisplayOrder(qReq.displayOrder() != null ? qReq.displayOrder() : qOrder);
                qOrder++;

                if (qReq.options() != null) {
                    int optOrder = 0;
                    for (OptionRequest optReq : qReq.options()) {
                        String labelEn = sanitizeRequired(optReq.labelEn());
                        String labelHi = sanitizeOrNull(optReq.labelHi());
                        QuestionOption option = new QuestionOption();
                        option.setQuestion(question);
                        option.setOptionValue(sanitizeRequired(optReq.value()));
                        option.setLabelEn(labelEn);
                        option.setLabelHi(labelHi != null ? labelHi : labelEn);
                        option.setDisplayOrder(optReq.displayOrder() != null ? optReq.displayOrder() : optOrder);
                        option.setActive(optReq.isActive() == null || optReq.isActive());
                        question.getOptions().add(option);
                        optOrder++;
                    }
                }

                section.getQuestions().add(question);
            }

            form.getSections().add(section);
        }

        Form saved = formRepository.save(form);
        return toResponse(saved, true);
    }

    private void validateFormRequest(FormRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        Set<String> seenKeys = new HashSet<>();
        List<QuestionRequest> allQuestions = new ArrayList<>();

        for (int sIdx = 0; sIdx < request.sections().size(); sIdx++) {
            SectionRequest sec = request.sections().get(sIdx);
            for (int qIdx = 0; qIdx < sec.questions().size(); qIdx++) {
                QuestionRequest q = sec.questions().get(qIdx);
                allQuestions.add(q);
                String prefix = "sections[" + sIdx + "].questions[" + qIdx + "]";

                String key = q.accessKey() == null ? "" : q.accessKey().trim();
                if (key.isEmpty() || !ALPHANUMERIC_PATTERN.matcher(key).matches()) {
                    fieldErrors.put(prefix + ".accessKey",
                            "accessKey must be non-blank and strictly alphanumeric (a-z, A-Z, 0-9)");
                } else if (!seenKeys.add(key)) {
                    fieldErrors.put(prefix + ".accessKey",
                            "Duplicate accessKey '" + key + "' within form");
                }

                FieldType type = null;
                try {
                    type = FieldType.valueOf(q.fieldType().trim().toUpperCase());
                } catch (Exception ex) {
                    fieldErrors.put(prefix + ".fieldType",
                            "Unsupported fieldType '" + q.fieldType() + "'. Allowed: TEXT, TEXTAREA, NUMBER, DROPDOWN, RADIO, CHECKBOX, DATE (images/files are not allowed)");
                }

                if (q.calculationMode() != null) {
                    try {
                        CalculationMode.valueOf(q.calculationMode().trim().toUpperCase());
                    } catch (Exception ex) {
                        fieldErrors.put(prefix + ".calculationMode",
                                "Invalid calculationMode '" + q.calculationMode() + "'. Allowed: MANUAL, AUTO");
                    }
                }

                if (type != null && type.requiresOptions()) {
                    List<OptionRequest> opts = q.options();
                    long activeOpts = opts == null ? 0 : opts.stream()
                            .filter(o -> o.isActive() == null || o.isActive())
                            .count();
                    if (activeOpts == 0) {
                        fieldErrors.put(prefix + ".options",
                                type + " question '" + key + "' must define at least one active option");
                    } else if (opts != null) {
                        Set<String> optValues = new HashSet<>();
                        for (int oIdx = 0; oIdx < opts.size(); oIdx++) {
                            OptionRequest opt = opts.get(oIdx);
                            String val = opt.value() == null ? "" : opt.value().trim();
                            if (!optValues.add(val)) {
                                fieldErrors.put(prefix + ".options[" + oIdx + "].value",
                                        "Duplicate option value '" + val + "'");
                            }
                        }
                    }
                }
            }
        }

        formulaEvaluatorService.validateFormFormulas(allQuestions, fieldErrors);

        if (!fieldErrors.isEmpty()) {
            throw new ValidationException("Form validation failed", fieldErrors);
        }
    }

    public FormResponse toResponse(Form form, boolean includeInactive) {
        List<SectionResponse> sectionResponses = form.getSections().stream()
                .filter(s -> includeInactive || (s.isActive() && s.getDeletedAt() == null))
                .sorted(Comparator.comparingInt(Section::getDisplayOrder))
                .map(s -> new SectionResponse(
                        s.getId(),
                        s.getTitle(),
                        s.getTitleHi(),
                        s.getDescription(),
                        s.getDescriptionHi(),
                        s.getDisplayOrder(),
                        s.isActive(),
                        s.getQuestions().stream()
                                .filter(q -> includeInactive || (q.isActive() && q.getDeletedAt() == null))
                                .sorted(Comparator.comparingInt(Question::getDisplayOrder))
                                .map(q -> new QuestionResponse(
                                        q.getId(),
                                        q.getAccessKey(),
                                        q.getLabel(),
                                        q.getLabelHi(),
                                        q.getPlaceholder(),
                                        q.getPlaceholderHi(),
                                        q.getDefaultValue(),
                                        q.getFieldType().name(),
                                        q.getUnit(),
                                        q.isRequired(),
                                        q.isEditable(),
                                        q.isActive(),
                                        q.getCalculationMode().name(),
                                        q.getCalculationExpression(),
                                        q.getDisplayOrder(),
                                        q.getOptions().stream()
                                                .filter(o -> includeInactive || (o.isActive() && o.getDeletedAt() == null))
                                                .sorted(Comparator.comparingInt(QuestionOption::getDisplayOrder))
                                                .map(o -> new OptionResponse(
                                                        o.getId(),
                                                        o.getOptionValue(),
                                                        o.getLabelEn(),
                                                        o.getLabelHi(),
                                                        o.getDisplayOrder(),
                                                        o.isActive()
                                                ))
                                                .toList()
                                ))
                                .toList()
                ))
                .toList();

        return new FormResponse(
                form.getId(),
                form.getFormGroupId(),
                form.getTitle(),
                form.getTitleHi(),
                form.getDescription(),
                form.getDescriptionHi(),
                form.getVersion(),
                form.isActive(),
                form.getCreatedAt(),
                form.getUpdatedAt(),
                sectionResponses
        );
    }

    private String sanitizeRequired(String value) {
        String cleaned = inputSanitizer.sanitize(value);
        return cleaned == null ? "" : cleaned;
    }

    private String sanitizeOrNull(String value) {
        String cleaned = inputSanitizer.sanitize(value);
        return (cleaned == null || cleaned.isEmpty()) ? null : cleaned;
    }
}
