package com.smartbank.identity.controller;

import com.smartbank.identity.dto.LoginRequest;
import com.smartbank.identity.dto.LoginResponse;
import com.smartbank.identity.dto.RegisterRequest;
import com.smartbank.identity.dto.UserDetailsResponse;
import com.smartbank.identity.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<UserDetailsResponse> register(@RequestBody RegisterRequest request) {
        return ResponseEntity.ok(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @GetMapping("/me")
    public ResponseEntity<UserDetailsResponse> getCurrentUser() {
        return ResponseEntity.ok(authService.getCurrentUser());
    }
}