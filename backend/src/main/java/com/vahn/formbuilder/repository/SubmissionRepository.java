package com.vahn.formbuilder.repository;

import com.vahn.formbuilder.entity.Submission;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {
    Page<Submission> findAllByOrderBySubmittedAtDesc(Pageable pageable);
    Page<Submission> findBySubmittedByIdOrderBySubmittedAtDesc(UUID userId, Pageable pageable);
}
