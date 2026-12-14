package com.vahn.formbuilder.repository;

import com.vahn.formbuilder.entity.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface QuestionRepository extends JpaRepository<Question, UUID> {
    Optional<Question> findByIdAndFormIdAndDeletedAtIsNull(UUID id, UUID formId);
}
