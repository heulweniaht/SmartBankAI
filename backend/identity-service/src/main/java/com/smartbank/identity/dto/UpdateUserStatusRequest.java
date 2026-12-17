package com.smartbank.identity.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UpdateUserStatusRequest {
    @NotBlank(message = "Status is required")
    @Pattern(regexp = "ACTIVE|SUSPENDED|CLOSED", message = "Status must be ACTIVE, SUSPENDED, or CLOSED")
    private String status;
}
