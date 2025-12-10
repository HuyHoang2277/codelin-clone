package com.codelin.paymentservice.dto;

import lombok.Builder;
import lombok.Data;
import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
public class ChartDataResponse {
    private List<String> labels;

    private List<BigDecimal> currentData;
    private List<BigDecimal> previousData;

    private BigDecimal totalRevenue;
    private Double growthRate;
    private String comparisonLabel;

    private List<TopCourseDto> topCourses;
}