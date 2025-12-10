package com.codelin.courseservice.config;

import com.codelin.courseservice.entity.*;
import com.codelin.courseservice.enums.CourseStatus;
import com.codelin.courseservice.enums.VideoType;
import com.codelin.courseservice.repository.*;
import com.codelin.courseservice.util.SlugUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final CategoryRepository categoryRepository;
    private final CourseRepository courseRepository;
    private final ChapterRepository chapterRepository;
    private final LessonRepository lessonRepository;
    private final CouponRepository couponRepository;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        if (courseRepository.count() > 0) {
            System.out.println(">>> COURSE SEEDER: Dữ liệu đã tồn tại. Bỏ qua.");
            return;
        }

        System.out.println(">>> COURSE SEEDER: Đang khởi tạo dữ liệu mẫu...");

        List<Category> categories = createCategories();

        createCoupons();

        createCourses(categories);

        System.out.println(">>> COURSE SEEDER: Hoàn tất! Đã tạo Danh mục, Coupon và 100 Khóa học.");
    }

    private List<Category> createCategories() {
        List<String> names = Arrays.asList(
                "Backend", "Frontend", "Database",
                "DevOps", "Mobile App", "AI - Machine Learning", "Blockchain"
        );
        List<Category> savedCategories = new ArrayList<>();
        int order = 1;
        for (String name : names) {
            Category category = Category.builder()
                    .name(name)
                    .slug(SlugUtil.makeSlug(name))
                    .sortOrder(order++)
                    .parent(null)
                    .build();
            savedCategories.add(categoryRepository.save(category));
        }
        return savedCategories;
    }

    private void createCoupons() {
        couponRepository.save(Coupon.builder().code("WELCOME10").discountPercent(10).maxDiscountAmount(BigDecimal.valueOf(50000)).minOrderValue(BigDecimal.valueOf(100000)).validFrom(LocalDateTime.now()).validTo(LocalDateTime.now().plusMonths(1)).maxUsage(100).usageCount(0).status("ACTIVE").build());
        couponRepository.save(Coupon.builder().code("SUPER20").discountPercent(20).maxDiscountAmount(BigDecimal.valueOf(200000)).minOrderValue(BigDecimal.valueOf(500000)).validFrom(LocalDateTime.now()).validTo(LocalDateTime.now().plusMonths(1)).maxUsage(50).usageCount(0).status("ACTIVE").build());
        couponRepository.save(Coupon.builder().code("GIAM50K").discountAmount(BigDecimal.valueOf(50000)).minOrderValue(BigDecimal.valueOf(200000)).validFrom(LocalDateTime.now()).validTo(LocalDateTime.now().plusWeeks(2)).maxUsage(20).usageCount(0).status("ACTIVE").build());
        couponRepository.save(Coupon.builder().code("BIGSALE100").discountAmount(BigDecimal.valueOf(100000)).minOrderValue(BigDecimal.valueOf(1000000)).validFrom(LocalDateTime.now()).validTo(LocalDateTime.now().plusDays(5)).maxUsage(10).usageCount(0).status("ACTIVE").build());
        couponRepository.save(Coupon.builder().code("EXPIRED").discountPercent(50).validFrom(LocalDateTime.now().minusMonths(2)).validTo(LocalDateTime.now().minusMonths(1)).maxUsage(10).usageCount(0).status("EXPIRED").build());
    }

    private void createCourses(List<Category> categories) {
        Random random = new Random();

        String[] prefixes = {"Lập trình", "Thành thạo", "Tuyệt đỉnh", "Tự học", "Xây dựng dự án", "Master", "Zero to Hero"};
        String[] techNames = {"Java Spring Boot", "ReactJS", "NodeJS", "Angular", "VueJS", "Python Django", "Golang", "Docker & K8s", "Flutter", "C# .NET"};

        String[] images = {
                "https://res.cloudinary.com/dngymx6ed/image/upload/v1764821121/f0qweemaxdt1d82mfebr.webp",
                "https://res.cloudinary.com/dngymx6ed/image/upload/v1764821073/pyujmvvtud3ezcmnyiqp.jpg",
                "https://res.cloudinary.com/dngymx6ed/image/upload/v1764821159/t3qfa7t7eio2n0owjyqr.png",
                "https://res.cloudinary.com/dngymx6ed/image/upload/v1764821133/f3yplutkhfmv0l2mexnz.jpg"
        };

        for (int i = 1; i <= 100; i++) {
            String prefix = prefixes[random.nextInt(prefixes.length)];
            String tech = techNames[random.nextInt(techNames.length)];
            String courseTitle = String.format("%s %s", prefix, tech);

            boolean isFree = random.nextBoolean();
            BigDecimal price = BigDecimal.ZERO;
            BigDecimal discountPrice = BigDecimal.ZERO;

            if (!isFree) {
                price = BigDecimal.valueOf((random.nextInt(20) + 1) * 100000);
                discountPrice = price.multiply(BigDecimal.valueOf(0.8));
            }

            Category randomCat = categories.get(random.nextInt(categories.size()));

            Course course = Course.builder()
                    .title(courseTitle)
                    .slug(SlugUtil.makeSlug(courseTitle) + "-" + System.currentTimeMillis())
                    .description("<p>Đây là khóa học giả lập dữ liệu số " + i + ". Nội dung chi tiết về " + tech + " sẽ giúp bạn đi làm ngay.</p>")
                    .price(price)
                    .discountPrice(discountPrice)
                    .thumbnailUrl(images[random.nextInt(images.length)])
                    .status(CourseStatus.PUBLISHED)
                    .instructorId(1L)
                    .categories(new HashSet<>(Collections.singletonList(randomCat)))
                    .averageRating(4.0 + random.nextDouble())
                    .reviewCount(random.nextInt(100))
                    .build();

            Course savedCourse = courseRepository.save(course);
            createChaptersAndLessons(savedCourse);
        }
    }

    private void createChaptersAndLessons(Course course) {
        String[] videoUrls = {
                "https://www.youtube.com/watch?v=NclbvXqvnyA",
                "https://www.youtube.com/watch?v=s69IWlC7Tpo",
                "https://www.youtube.com/watch?v=O79-D0bSx3M",
                "https://www.youtube.com/watch?v=As6H9dFzyo8",
                "https://www.youtube.com/watch?v=uqrkwW9XsD4"
        };
        Random random = new Random();

        for (int i = 1; i <= 3; i++) {
            Chapter chapter = Chapter.builder()
                    .title("Chương " + i + ": Kiến thức nền tảng phần " + i)
                    .course(course)
                    .sortOrder(i)
                    .build();
            Chapter savedChapter = chapterRepository.save(chapter);

            for (int j = 1; j <= 3; j++) {
                boolean isPreview = (i == 1 && j == 1);

                Lesson lesson = Lesson.builder()
                        .chapter(savedChapter)
                        .title("Bài " + j + ": Hướng dẫn thực hành bước " + j)
                        .content("Nội dung bài học...")
                        .videoType(VideoType.YOUTUBE)
                        .videoUrl(videoUrls[random.nextInt(videoUrls.length)])
                        .durationSeconds(600L)
                        .sortOrder(j)
                        .isPreviewable(isPreview)
                        .status("PUBLISHED")
                        .build();
                lessonRepository.save(lesson);
            }
        }
    }
}