package com.codelin.paymentservice.repository;

import com.codelin.paymentservice.dto.TopCourseDto;
import com.codelin.paymentservice.entity.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<PaymentTransaction, Long> {

    Optional<PaymentTransaction> findByTransactionNo(String transactionNo);
    List<PaymentTransaction> findAllByOrderByCreatedAtDesc();

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM PaymentTransaction p WHERE p.status = 'SUCCESS'")
    BigDecimal sumTotalRevenue();

    @Query("SELECT DATE(p.createdAt), SUM(p.amount) FROM PaymentTransaction p " +
            "WHERE p.status = 'SUCCESS' AND p.createdAt BETWEEN :start AND :end " +
            "GROUP BY DATE(p.createdAt) " +
            "ORDER BY DATE(p.createdAt)")
    List<Object[]> getRevenueDailyBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT MONTH(p.createdAt), SUM(p.amount) FROM PaymentTransaction p " +
            "WHERE p.status = 'SUCCESS' AND YEAR(p.createdAt) = :year " +
            "GROUP BY MONTH(p.createdAt) " +
            "ORDER BY MONTH(p.createdAt)")
    List<Object[]> getRevenueByMonthInYear(@Param("year") int year);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM PaymentTransaction p WHERE p.status = 'SUCCESS' AND p.createdAt BETWEEN :start AND :end")
    BigDecimal sumRevenueBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);


    @Query("SELECT new com.codelin.paymentservice.dto.TopCourseDto(p.courseId, COUNT(p), SUM(p.amount)) " +
            "FROM PaymentTransaction p " +
            "WHERE p.status = 'SUCCESS' AND p.createdAt BETWEEN :start AND :end " +
            "GROUP BY p.courseId " +
            "ORDER BY COUNT(p) DESC LIMIT 5")
    List<TopCourseDto> findTopCourses(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);


    @Query("SELECT COUNT(p) FROM PaymentTransaction p WHERE p.status = 'SUCCESS' AND p.createdAt BETWEEN :start AND :end")
    Long countOrdersBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(p) FROM PaymentTransaction p WHERE p.status = 'SUCCESS'")
    Long countTotalSold();
}