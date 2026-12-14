package com.vahn.formbuilder.controller;

import com.vahn.formbuilder.dto.AuthDtos.LoginRequest;
import com.vahn.formbuilder.dto.AuthDtos.LoginResponse;
import com.vahn.formbuilder.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }
}
