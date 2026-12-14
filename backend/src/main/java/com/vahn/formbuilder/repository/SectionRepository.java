package com.vahn.formbuilder.repository;

import com.vahn.formbuilder.entity.Section;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface SectionRepository extends JpaRepository<Section, UUID> {
    Optional<Section> findByIdAndFormIdAndDeletedAtIsNull(UUID id, UUID formId);
}
