package com.codelin.paymentservice.client;

import lombok.Data; // Import Lombok
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "course-service", path = "/api/v1/courses") // Thêm path chuẩn
public interface CourseClient {

    @GetMapping("/detail/{id}")
    CourseResponse getCourseDetail(@PathVariable("id") Long id);

    @Data
    class CourseResponse {
        private String title;
    }
}