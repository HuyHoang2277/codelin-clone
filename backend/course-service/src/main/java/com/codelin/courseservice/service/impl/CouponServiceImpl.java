package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.dto.CouponRequest;
import com.codelin.courseservice.dto.CouponResponse;
import com.codelin.courseservice.entity.Coupon;
import com.codelin.courseservice.repository.CouponRepository;
import com.codelin.courseservice.service.CouponService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
public class CouponServiceImpl implements CouponService {

    private final CouponRepository couponRepository;

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    private static final String REDIS_KEY_PREFIX = "codelin:coupons:";

    private CouponResponse mapToResponse(Coupon entity) {
        return CouponResponse.builder()
                .id(entity.getId())
                .code(entity.getCode())
                .discountPercent(entity.getDiscountPercent())
                .discountAmount(entity.getDiscountAmount())
                .maxDiscountAmount(entity.getMaxDiscountAmount())
                .minOrderValue(entity.getMinOrderValue())
                .validFrom(entity.getValidFrom())
                .validTo(entity.getValidTo())
                .maxUsage(entity.getMaxUsage())
                .usageCount(entity.getUsageCount())
                .status(entity.getStatus())
                .build();
    }

    @Override
    @Transactional
    public CouponResponse createCoupon(CouponRequest request) {
        if (couponRepository.existsByCode(request.getCode())) {
            throw new RuntimeException("Mã giảm giá '" + request.getCode() + "' đã tồn tại!");
        }
        if (request.getValidFrom().isAfter(request.getValidTo())) {
            throw new RuntimeException("Ngày bắt đầu phải trước ngày kết thúc!");
        }

        Coupon coupon = Coupon.builder()
                .code(request.getCode())
                .discountPercent(request.getDiscountPercent())
                .discountAmount(request.getDiscountAmount())
                .maxDiscountAmount(request.getMaxDiscountAmount())
                .minOrderValue(request.getMinOrderValue())
                .validFrom(request.getValidFrom())
                .validTo(request.getValidTo())
                .maxUsage(request.getMaxUsage())
                .usageCount(0)
                .status("ACTIVE")
                .build();

        return mapToResponse(couponRepository.save(coupon));
    }

    @Override
    @Transactional
    public CouponResponse updateCoupon(Long id, CouponRequest request) {
        Coupon coupon = couponRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Mã giảm giá không tồn tại"));

        coupon.setDiscountPercent(request.getDiscountPercent());
        coupon.setDiscountAmount(request.getDiscountAmount());
        coupon.setMaxDiscountAmount(request.getMaxDiscountAmount());
        coupon.setMinOrderValue(request.getMinOrderValue());
        coupon.setValidFrom(request.getValidFrom());
        coupon.setValidTo(request.getValidTo());
        coupon.setMaxUsage(request.getMaxUsage());

        if (coupon.getValidTo().isAfter(LocalDateTime.now())) {
            coupon.setStatus("ACTIVE");
        }

        Coupon saved = couponRepository.save(coupon);

        String key = REDIS_KEY_PREFIX + coupon.getCode();
        redisTemplate.delete(key);
        System.out.println(">>> REDIS: Delete cache key: " + key);

        return mapToResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<CouponResponse> getAllCoupons(int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("id").descending());
        return couponRepository.findAll(pageable).map(this::mapToResponse);
    }

    @Override
    public CouponResponse getCouponByCode(String code) {
        String key = REDIS_KEY_PREFIX + code;

        try {
            String json = (String) redisTemplate.opsForValue().get(key);
            if (json != null) {
                // System.out.println(">>> REDIS HIT: " + key);
                return objectMapper.readValue(json, CouponResponse.class);
            }
        } catch (Exception e) {
            System.err.println("Lỗi Redis: " + e.getMessage());
        }

        Coupon coupon = couponRepository.findByCode(code)
                .orElseThrow(() -> new RuntimeException("Mã giảm giá không tồn tại"));

        if (coupon.getValidTo().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Mã giảm giá đã hết hạn!");
        }
        if (coupon.getMaxUsage() != null && coupon.getUsageCount() >= coupon.getMaxUsage()) {
            throw new RuntimeException("Mã giảm giá đã hết lượt sử dụng!");
        }

        CouponResponse response = mapToResponse(coupon);

        try {
            String jsonStr = objectMapper.writeValueAsString(response);
            redisTemplate.opsForValue().set(key, jsonStr, 10, TimeUnit.MINUTES);
        } catch (JsonProcessingException e) {
            e.printStackTrace();
        }

        return response;
    }

    @Override
    @Transactional
    public void deleteCoupon(Long id) {
        Coupon coupon = couponRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy mã giảm giá"));

        String code = coupon.getCode();

        try {
            couponRepository.deleteById(id);
            redisTemplate.delete(REDIS_KEY_PREFIX + code);
        } catch (Exception e) {
            throw new RuntimeException("Không thể xóa mã này vì đã có người sử dụng!");
        }
    }

    @Override
    @Transactional
    public void useCoupon(String code) {
        if (code == null || code.isEmpty()) return;

        Coupon coupon = couponRepository.findByCode(code).orElse(null);
        if (coupon != null) {
            coupon.setUsageCount(coupon.getUsageCount() + 1);

            if (coupon.getMaxUsage() != null && coupon.getUsageCount() >= coupon.getMaxUsage()) {
                coupon.setStatus("INACTIVE");
            }

            couponRepository.save(coupon);

            redisTemplate.delete(REDIS_KEY_PREFIX + code);
            System.out.println(">>> Coupon Used: " + code + " | Count: " + coupon.getUsageCount());
        }
    }
}