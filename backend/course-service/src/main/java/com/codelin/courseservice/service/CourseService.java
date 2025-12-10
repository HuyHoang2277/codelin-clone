package com.codelin.courseservice.service;

import com.codelin.courseservice.dto.*;
import org.springframework.data.domain.Page;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map; // Nhớ import Map

public interface CourseService {

    CourseResponse createCourse(CourseRequest request, MultipartFile thumbnail, Long userId);

    CourseResponse updateCourse(Long id, CourseUpdateRequest request, MultipartFile thumbnail);

    void deleteCourse(Long id);

    void changeCourseStatus(Long id, String status);

    CourseResponse getCourseBySlug(String slug);

    CourseResponse getCourseById(Long id);

    List<CourseResponse> getAllCoursesAdmin();

    CourseDetailResponse getCourseDetail(Long id);

    Page<CourseResponse> getPublishedCourses(int page, int size);

    List<UserCourseResponse> getMyCourses(Long userId);

    Map<String, Long> getUserActivityLog(Long userId);
}