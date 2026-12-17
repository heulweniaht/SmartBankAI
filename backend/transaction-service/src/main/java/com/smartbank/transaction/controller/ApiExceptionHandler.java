package com.smartbank.transaction.controller;

import com.smartbank.transaction.repository.TransactionStore.IdempotencyConflictException;
import com.smartbank.transaction.service.AdminReviewService.AdminReviewConflictException;
import com.smartbank.transaction.service.TransactionService.InvalidTransactionFilterException;
import com.smartbank.transaction.service.TransactionService.TransactionNotFoundException;
import java.time.OffsetDateTime;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler({
        TransferController.InvalidIdempotencyKeyException.class,
        TransferController.InvalidTransactionQueryException.class,
        InvalidTransactionFilterException.class,
        MethodArgumentNotValidException.class
    })
    ResponseEntity<Map<String, Object>> badRequest(Exception exception) {
        return response(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", exception.getMessage());
    }

    @ExceptionHandler({IdempotencyConflictException.class, AdminReviewConflictException.class})
    ResponseEntity<Map<String, Object>> conflict(Exception exception) {
        return response(HttpStatus.CONFLICT, "CONFLICT", exception.getMessage());
    }

    @ExceptionHandler(TransactionNotFoundException.class)
    ResponseEntity<Map<String, Object>> notFound(Exception exception) {
        return response(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND", "Transaction not found");
    }

    private ResponseEntity<Map<String, Object>> response(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(Map.of(
                "timestamp", OffsetDateTime.now(),
                "status", status.value(),
                "code", code,
                "message", message == null || message.isBlank() ? status.getReasonPhrase() : message));
    }
}
