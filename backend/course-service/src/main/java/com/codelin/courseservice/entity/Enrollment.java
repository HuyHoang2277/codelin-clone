package com.codelin.courseservice.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "enrollments", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"user_id", "course_id"}) // User chỉ học 1 khóa 1 lần
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Enrollment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @Column(name = "status")
    private String status; // 'ACTIVE', 'COMPLETED', 'CANCELLED'

    @Column(name = "price_paid")
    private BigDecimal pricePaid;

    @Column(name = "coupon_code")
    private String couponCode;

    // --- CÁC TRƯỜNG ĐƯỢC THÊM LẠI (Để tính % tiến độ) ---
    @Column(name = "progress_percent")
    private Double progressPercent;

    @Column(name = "is_completed")
    private Boolean isCompleted;
    // ----------------------------------------------------

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public LocalDateTime getEnrolledAt() {
        return this.createdAt;
    }
}