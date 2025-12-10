package com.codelin.courseservice.dto;

import lombok.Builder;
import lombok.Data;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class CouponResponse implements Serializable {
    private Long id;
    private String code;
    private Integer discountPercent;
    private BigDecimal discountAmount;
    private BigDecimal maxDiscountAmount;
    private BigDecimal minOrderValue;

    private LocalDateTime validFrom;
    private LocalDateTime validTo;

    private Integer maxUsage;
    private Integer usageCount;
    private String status;
}