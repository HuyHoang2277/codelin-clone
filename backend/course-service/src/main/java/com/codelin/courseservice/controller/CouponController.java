package com.codelin.courseservice.controller;

import com.codelin.courseservice.dto.CouponRequest;
import com.codelin.courseservice.service.CouponService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/coupons")
@RequiredArgsConstructor
public class CouponController {

    private final CouponService couponService;

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> createCoupon(@RequestBody @Valid CouponRequest request) {
        try {
            return ResponseEntity.ok(couponService.createCoupon(request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> updateCoupon(
            @PathVariable("id") Long id,
            @RequestBody @Valid CouponRequest request) {
        try {
            return ResponseEntity.ok(couponService.updateCoupon(id, request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getAllCoupons(
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size) { // Size mặc định nên nhỏ hơn 100
        return ResponseEntity.ok(couponService.getAllCoupons(page, size));
    }

    @GetMapping("/check/{code}")
    public ResponseEntity<?> checkCoupon(@PathVariable("code") String code) {
        try {
            return ResponseEntity.ok(couponService.getCouponByCode(code));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> deleteCoupon(@PathVariable("id") Long id) {
        try {
            couponService.deleteCoupon(id);
            return ResponseEntity.ok("Xóa mã giảm giá thành công");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}