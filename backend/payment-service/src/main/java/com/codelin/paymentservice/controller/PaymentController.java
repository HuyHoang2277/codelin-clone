package com.codelin.paymentservice.controller;

import com.codelin.paymentservice.dto.event.PaymentEvent;
import com.codelin.paymentservice.service.PaymentService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/create")
    public ResponseEntity<?> createPayment(
            @RequestParam Long userId,
            @RequestParam Long courseId,
            @RequestParam String courseName,
            @RequestParam BigDecimal amount,
            @RequestParam(required = false) String couponCode,
            HttpServletRequest request
    ) {
        // Gọi service với đủ 6 tham số
        String paymentUrl = paymentService.createPayment(userId, courseId, courseName, amount, couponCode, request);
        return ResponseEntity.ok(paymentUrl);
    }

    @GetMapping("/vn-pay-callback")
    public void vnPayCallback(HttpServletRequest request, HttpServletResponse response) throws IOException {
        Map<String, String> queryParams = request.getParameterMap().entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue()[0]));

        PaymentEvent event = paymentService.handleCallback(queryParams);

        String frontendUrl = "http://127.0.0.1:5500/frontend/user-app/html";
        if ("SUCCESS".equals(event.getStatus())) {
            response.sendRedirect(frontendUrl + "/payment-success.html");
        } else {
            response.sendRedirect(frontendUrl + "/payment-failed.html");
        }
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getAllTransactions() {
        return ResponseEntity.ok(paymentService.getAllTransactions());
    }


    @GetMapping("/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getStats(@RequestParam(defaultValue = "2025") int year) {
        int currentYear = (year > 0) ? year : LocalDate.now().getYear();
        return ResponseEntity.ok(paymentService.getStats(currentYear));
    }

    @GetMapping("/chart")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getChart(@RequestParam String type) {
        return ResponseEntity.ok(paymentService.getChartData(type));
    }
}