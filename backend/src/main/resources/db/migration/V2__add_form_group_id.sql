ALTER TABLE forms ADD COLUMN form_group_id UUID;

UPDATE forms SET form_group_id = id WHERE form_group_id IS NULL;

ALTER TABLE forms ALTER COLUMN form_group_id SET NOT NULL;

CREATE INDEX idx_forms_group_id ON forms(form_group_id);
