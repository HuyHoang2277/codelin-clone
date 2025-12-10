package com.codelin.courseservice.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.util.List;

@Data
public class CourseUpdateRequest {
    private String title;
    private String description;
    private BigDecimal price;
    private BigDecimal discountPrice;
    private String status;
    private List<Long> categoryIds;
}