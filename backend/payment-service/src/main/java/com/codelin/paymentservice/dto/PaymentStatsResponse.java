package com.codelin.paymentservice.dto;

import lombok.Builder;
import lombok.Data;
import java.math.BigDecimal;

@Data
@Builder
public class PaymentStatsResponse {
    private BigDecimal totalRevenue;
    private Long totalCoursesSold;

    private BigDecimal todayRevenue;

    private BigDecimal thisMonthRevenue;
    private BigDecimal lastMonthRevenue;
    private Double monthlyGrowth;

    private Long thisMonthOrders;
    private Long lastMonthOrders;
    private Double orderGrowth;
}