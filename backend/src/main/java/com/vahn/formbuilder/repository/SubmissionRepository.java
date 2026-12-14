package com.vahn.formbuilder.repository;

import com.vahn.formbuilder.entity.Submission;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {
    @EntityGraph(attributePaths = {"form", "submittedBy"})
    Page<Submission> findAllByOrderBySubmittedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"form", "submittedBy"})
    Page<Submission> findBySubmittedByIdOrderBySubmittedAtDesc(UUID userId, Pageable pageable);
}
