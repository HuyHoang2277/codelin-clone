package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.dto.ReviewRequest;
import com.codelin.courseservice.dto.ReviewResponse;
import com.codelin.courseservice.entity.Course;
import com.codelin.courseservice.entity.Review;
import com.codelin.courseservice.entity.UserSummary;
import com.codelin.courseservice.exception.ResourceNotFoundException;
import com.codelin.courseservice.repository.CourseRepository;
import com.codelin.courseservice.repository.EnrollmentRepository;
import com.codelin.courseservice.repository.ReviewRepository;
import com.codelin.courseservice.repository.UserSummaryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewServiceImpl {

    private final ReviewRepository reviewRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final UserSummaryRepository userSummaryRepository;

    @Transactional
    public void createReview(Long userId, ReviewRequest request) {
        // 1. Check đã mua khóa học chưa
        boolean isEnrolled = enrollmentRepository.existsByUserIdAndCourseId(userId, request.getCourseId());
        if (!isEnrolled) {
            throw new RuntimeException("Bạn phải tham gia khóa học mới được đánh giá.");
        }

        // 2. Check đã đánh giá chưa
        if (reviewRepository.findByUserIdAndCourseId(userId, request.getCourseId()).isPresent()) {
            throw new RuntimeException("Bạn đã đánh giá khóa học này rồi!");
        }

        Course course = courseRepository.findById(request.getCourseId())
                .orElseThrow(() -> new ResourceNotFoundException("Khóa học không tồn tại"));

        // [FIX LỖI 1452] Đảm bảo UserSummary tồn tại trước khi lưu Review
        // Nếu Kafka chưa sync kịp, ta tạo tạm một user summary để thỏa mãn khóa ngoại
        UserSummary userSummary = userSummaryRepository.findById(userId)
                .orElseGet(() -> {
                    UserSummary newUser = UserSummary.builder()
                            .id(userId) // Quan trọng: Set đúng ID đang thực hiện
                            .username("user_" + userId)
                            .fullName("Học viên (Chưa đồng bộ)")
                            .avatarUrl("https://via.placeholder.com/150")
                            .build();
                    return userSummaryRepository.save(newUser);
                });

        // Lấy tên hiển thị ưu tiên
        String displayName = (userSummary.getFullName() != null && !userSummary.getFullName().isEmpty())
                ? userSummary.getFullName()
                : userSummary.getUsername();

        // 4. Lưu Review
        Review review = Review.builder()
                .userId(userId)
                .course(course)
                .rating(request.getRating())
                .content(request.getContent())
                .username(displayName)
                // .userSummary sẽ tự map qua userId nhờ JPA relation
                .build();

        reviewRepository.save(review);

        // 5. Update Rating
        updateCourseRating(course);
    }

    public Page<ReviewResponse> getReviewsByCourse(Long courseId, Pageable pageable) {
        Page<Review> reviewPage = reviewRepository.findByCourseIdOrderByCreatedAtDesc(courseId, pageable);
        return reviewPage.map(this::mapToResponse);
    }

    @Transactional
    public void deleteReviewAdmin(Long reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Đánh giá không tồn tại"));

        Course course = review.getCourse();
        reviewRepository.delete(review);
        reviewRepository.flush();

        updateCourseRating(course);
    }

    private void updateCourseRating(Course course) {
        Double avg = reviewRepository.getAverageRating(course.getId());
        Long count = reviewRepository.countByCourseId(course.getId());

        double rating = avg != null ? Math.round(avg * 10.0) / 10.0 : 0.0;

        course.setAverageRating(rating);
        course.setReviewCount(count.intValue());
        courseRepository.save(course);
    }

    private ReviewResponse mapToResponse(Review r) {
        String name = r.getUsername();
        String avatar = null;

        if (r.getUserSummary() != null) {
            UserSummary u = r.getUserSummary();
            name = (u.getFullName() != null) ? u.getFullName() : u.getUsername();
            avatar = u.getAvatarUrl();
        }

        return ReviewResponse.builder()
                .id(r.getId())
                .content(r.getContent())
                .rating(r.getRating())
                .userId(r.getUserId())
                .username(name)
                .avatar(avatar)
                .createdAt(r.getCreatedAt() != null ? r.getCreatedAt().toString() : "")
                .build();
    }
}