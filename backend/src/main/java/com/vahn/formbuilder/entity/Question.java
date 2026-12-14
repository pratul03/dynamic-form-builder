package com.vahn.formbuilder.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "questions")
public class Question {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "section_id", nullable = false)
    private Section section;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "form_id", nullable = false)
    private Form form;

    @Column(name = "access_key", nullable = false, length = 64)
    private String accessKey;

    @Column(nullable = false, length = 500)
    private String label;

    @Column(name = "label_hi", length = 500)
    private String labelHi;

    @Column(length = 255)
    private String placeholder;

    @Column(name = "placeholder_hi", length = 255)
    private String placeholderHi;

    @Column(name = "default_value", length = 500)
    private String defaultValue;

    @Enumerated(EnumType.STRING)
    @Column(name = "field_type", nullable = false, length = 32)
    private FieldType fieldType;

    @Column(length = 32)
    private String unit;

    @Column(name = "is_required", nullable = false)
    private boolean required;

    @Column(name = "is_editable", nullable = false)
    private boolean editable = true;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "calculation_mode", nullable = false, length = 16)
    private CalculationMode calculationMode = CalculationMode.MANUAL;

    @Column(name = "calculation_expression", columnDefinition = "TEXT")
    private String calculationExpression;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC")
    @BatchSize(size = 50)
    private List<QuestionOption> options = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public Section getSection() { return section; }
    public void setSection(Section section) { this.section = section; }

    public Form getForm() { return form; }
    public void setForm(Form form) { this.form = form; }

    public String getAccessKey() { return accessKey; }
    public void setAccessKey(String accessKey) { this.accessKey = accessKey; }

    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }

    public String getLabelHi() { return labelHi; }
    public void setLabelHi(String labelHi) { this.labelHi = labelHi; }

    public String getPlaceholder() { return placeholder; }
    public void setPlaceholder(String placeholder) { this.placeholder = placeholder; }

    public String getPlaceholderHi() { return placeholderHi; }
    public void setPlaceholderHi(String placeholderHi) { this.placeholderHi = placeholderHi; }

    public String getDefaultValue() { return defaultValue; }
    public void setDefaultValue(String defaultValue) { this.defaultValue = defaultValue; }

    public FieldType getFieldType() { return fieldType; }
    public void setFieldType(FieldType fieldType) { this.fieldType = fieldType; }

    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }

    public boolean isRequired() { return required; }
    public void setRequired(boolean required) { this.required = required; }

    public boolean isEditable() { return editable; }
    public void setEditable(boolean editable) { this.editable = editable; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public CalculationMode getCalculationMode() { return calculationMode; }
    public void setCalculationMode(CalculationMode calculationMode) { this.calculationMode = calculationMode; }

    public String getCalculationExpression() { return calculationExpression; }
    public void setCalculationExpression(String calculationExpression) { this.calculationExpression = calculationExpression; }

    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }

    public List<QuestionOption> getOptions() { return options; }
    public void setOptions(List<QuestionOption> options) { this.options = options; }
}
