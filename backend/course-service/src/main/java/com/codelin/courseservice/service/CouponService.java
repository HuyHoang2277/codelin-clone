package com.codelin.courseservice.service;

import com.codelin.courseservice.dto.CouponRequest;
import com.codelin.courseservice.dto.CouponResponse;
import org.springframework.data.domain.Page;

public interface CouponService {
    CouponResponse createCoupon(CouponRequest request);
    CouponResponse updateCoupon(Long id, CouponRequest request);
    Page<CouponResponse> getAllCoupons(int page, int size);
    CouponResponse getCouponByCode(String code);
    void deleteCoupon(Long id);
    void useCoupon(String code);
}