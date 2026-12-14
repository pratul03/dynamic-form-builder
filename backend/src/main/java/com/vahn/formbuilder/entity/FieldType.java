package com.vahn.formbuilder.entity;

public enum FieldType {
    TEXT,
    TEXTAREA,
    NUMBER,
    DROPDOWN,
    RADIO,
    CHECKBOX,
    DATE;

    public boolean requiresOptions() {
        return this == DROPDOWN || this == RADIO || this == CHECKBOX;
    }
}
