package com.vahn.formbuilder.repository;

import com.vahn.formbuilder.entity.Form;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;
import java.util.UUID;

public interface FormRepository extends JpaRepository<Form, UUID> {

    Optional<Form> findByActiveTrueAndDeletedAtIsNull();

    Optional<Form> findByIdAndDeletedAtIsNull(UUID id);

    Optional<Form> findFirstByFormGroupIdAndDeletedAtIsNullOrderByActiveDescVersionDesc(UUID formGroupId);

    Page<Form> findByDeletedAtIsNullOrderByVersionDesc(Pageable pageable);

    @Query("SELECT COALESCE(MAX(f.version), 0) FROM Form f")
    int findMaxVersion();

    @Query("SELECT COALESCE(MAX(f.version), 0) FROM Form f WHERE f.formGroupId = :formGroupId")
    int findMaxVersionByFormGroupId(UUID formGroupId);
}
