package com.codelin.paymentservice.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class TopCourseDto {
    private Long courseId;
    private String courseName;
    private Long totalSold;
    private BigDecimal totalRevenue;

    public TopCourseDto(Long courseId, Long totalSold, BigDecimal totalRevenue) {
        this.courseId = courseId;
        this.totalSold = totalSold;
        this.totalRevenue = totalRevenue;
    }
}