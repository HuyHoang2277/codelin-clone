package com.codelin.paymentservice.service;

import com.codelin.paymentservice.dto.ChartDataResponse;
import com.codelin.paymentservice.dto.PaymentResponse;
import com.codelin.paymentservice.dto.PaymentStatsResponse;
import com.codelin.paymentservice.dto.event.PaymentEvent;
import jakarta.servlet.http.HttpServletRequest;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public interface PaymentService {

    String createPayment(Long userId, Long courseId, String courseName, BigDecimal amount, String couponCode, HttpServletRequest request);

    PaymentEvent handleCallback(Map<String, String> queryParams);

    List<PaymentResponse> getAllTransactions();

    PaymentStatsResponse getStats(int year);

    ChartDataResponse getChartData(String type);

    BigDecimal getTotalRevenue();

    List<BigDecimal> getMonthlyRevenue(int year);
}