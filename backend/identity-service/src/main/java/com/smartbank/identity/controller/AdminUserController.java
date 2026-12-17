package com.smartbank.identity.controller;

import com.smartbank.identity.dto.AdminUserResponse;
import com.smartbank.identity.dto.UpdateUserStatusRequest;
import com.smartbank.identity.dto.UserStatusAuditResponse;
import com.smartbank.identity.service.AdminUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {
    private final AdminUserService adminUserService;

    @GetMapping
    public Page<AdminUserResponse> listUsers(@PageableDefault(size = 20) Pageable pageable) {
        return adminUserService.listUsers(pageable);
    }

    @GetMapping("/{id}")
    public AdminUserResponse getUser(@PathVariable UUID id) {
        return adminUserService.getUser(id);
    }

    @PatchMapping("/{id}/status")
    public AdminUserResponse updateStatus(
        @PathVariable UUID id,
        @Valid @RequestBody UpdateUserStatusRequest request
    ) {
        return adminUserService.updateStatus(id, request.getStatus());
    }

    @GetMapping("/{id}/status-history")
    public List<UserStatusAuditResponse> getStatusHistory(@PathVariable UUID id) {
        return adminUserService.getStatusHistory(id);
    }
}
