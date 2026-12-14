package com.vahn.formbuilder.controller;

import com.vahn.formbuilder.dto.PageResponse;
import com.vahn.formbuilder.dto.SubmissionDtos.SubmissionRequest;
import com.vahn.formbuilder.dto.SubmissionDtos.SubmissionResponse;
import com.vahn.formbuilder.dto.SubmissionDtos.SubmissionSummaryResponse;
import com.vahn.formbuilder.service.SubmissionService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/submissions")
public class SubmissionController {

    private final SubmissionService submissionService;

    public SubmissionController(SubmissionService submissionService) {
        this.submissionService = submissionService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SubmissionResponse submit(@Valid @RequestBody SubmissionRequest request, Authentication auth) {
        return submissionService.submit(request, auth != null ? auth.getName() : null);
    }

    @PostMapping("/{formId}")
    @ResponseStatus(HttpStatus.CREATED)
    public SubmissionResponse submitToForm(
            @PathVariable UUID formId,
            @Valid @RequestBody SubmissionRequest request,
            Authentication auth) {
        return submissionService.submitToForm(formId, request, auth != null ? auth.getName() : null);
    }

    @GetMapping
    public PageResponse<SubmissionSummaryResponse> listSubmissions(
            @PageableDefault(size = 20) Pageable pageable,
            Authentication auth) {
        Pageable bounded = PageRequest.of(Math.max(0, pageable.getPageNumber()), Math.min(pageable.getPageSize(), 50));
        return PageResponse.from(submissionService.listSubmissions(auth.getName(), isAdmin(auth), bounded));
    }

    @GetMapping("/{id}")
    public SubmissionResponse getSubmission(@PathVariable UUID id, Authentication auth) {
        String username = auth != null ? auth.getName() : null;
        return submissionService.getSubmission(id, username, auth != null && isAdmin(auth));
    }

    private boolean isAdmin(Authentication auth) {
        return auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }
}
