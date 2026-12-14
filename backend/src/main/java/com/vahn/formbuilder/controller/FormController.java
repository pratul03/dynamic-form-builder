package com.vahn.formbuilder.controller;

import com.vahn.formbuilder.dto.FormDtos.FormRequest;
import com.vahn.formbuilder.dto.FormDtos.FormResponse;
import com.vahn.formbuilder.dto.FormDtos.FormSummaryResponse;
import com.vahn.formbuilder.dto.PageResponse;
import com.vahn.formbuilder.service.FormService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/forms")
public class FormController {

    private final FormService formService;

    public FormController(FormService formService) {
        this.formService = formService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FormResponse createForm(@Valid @RequestBody FormRequest request, Authentication auth) {
        return formService.createAndPublish(request, auth != null ? auth.getName() : null);
    }

    @PutMapping("/{id}")
    public FormResponse updateForm(
            @PathVariable UUID id,
            @Valid @RequestBody FormRequest request,
            Authentication auth) {
        return formService.updateForm(id, request, auth != null ? auth.getName() : null);
    }

    @GetMapping("/active")
    public FormResponse getActiveForm(
            @RequestParam(defaultValue = "false") boolean includeInactive,
            Authentication auth) {
        if (includeInactive) {
            boolean isAdmin = auth != null && auth.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
            if (!isAdmin) {
                throw new AccessDeniedException("Admin role required to view inactive form items");
            }
        }
        return formService.getActiveForm(includeInactive);
    }

    @GetMapping("/public/{id}")
    public FormResponse getPublicForm(@PathVariable UUID id) {
        return formService.getPublicFormById(id);
    }

    @PostMapping("/{id}/publish")
    public FormResponse publishForm(@PathVariable UUID id) {
        return formService.publishExistingForm(id);
    }

    @GetMapping
    public PageResponse<FormSummaryResponse> listForms(@PageableDefault(size = 20) Pageable pageable) {
        Pageable bounded = PageRequest.of(Math.max(0, pageable.getPageNumber()), Math.min(pageable.getPageSize(), 50));
        return PageResponse.from(formService.listForms(bounded));
    }

    @GetMapping("/{id}")
    public FormResponse getFormById(@PathVariable UUID id) {
        return formService.getFormById(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void softDeleteForm(@PathVariable UUID id) {
        formService.softDeleteForm(id);
    }

    @PatchMapping("/{id}/sections/{sectionId}/deactivate")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivateSection(@PathVariable UUID id, @PathVariable UUID sectionId) {
        formService.deactivateSection(id, sectionId);
    }

    @PatchMapping("/{id}/questions/{questionId}/deactivate")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivateQuestion(@PathVariable UUID id, @PathVariable UUID questionId) {
        formService.deactivateQuestion(id, questionId);
    }
}
