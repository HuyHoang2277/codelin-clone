package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.dto.CategoryRequest;
import com.codelin.courseservice.dto.CategoryResponse;
import com.codelin.courseservice.entity.Category;
import com.codelin.courseservice.repository.CategoryRepository;
import com.codelin.courseservice.service.CategoryService;
import com.codelin.courseservice.util.SlugUtil;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CategoryServiceImpl implements CategoryService {

    private final CategoryRepository categoryRepository;

    private final RedisTemplate<String, Object> redisTemplate;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    private static final String REDIS_KEY_CATEGORIES = "codelin:categories:all";

    private CategoryResponse mapToResponse(Category entity) {
        return CategoryResponse.builder()
                .id(entity.getId())
                .name(entity.getName())
                .slug(entity.getSlug())
                .sortOrder(entity.getSortOrder())
                .parentId(entity.getParent() != null ? entity.getParent().getId() : null)
                .parentName(entity.getParent() != null ? entity.getParent().getName() : null)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        try {
            String json = (String) redisTemplate.opsForValue().get(REDIS_KEY_CATEGORIES);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<List<CategoryResponse>>() {});
            }
        } catch (Exception e) {
            System.err.println("Lỗi Redis (vẫn chạy tiếp DB): " + e.getMessage());
        }

        List<Category> categories = categoryRepository.findAll();

        List<CategoryResponse> responseList = categories.stream()
                .map(this::mapToResponse)
                .sorted(Comparator.comparing(CategoryResponse::getParentId, Comparator.nullsFirst(Comparator.naturalOrder()))
                        .thenComparing(CategoryResponse::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.toList());

        try {
            String jsonStr = objectMapper.writeValueAsString(responseList);
            redisTemplate.opsForValue().set(REDIS_KEY_CATEGORIES, jsonStr, 1, TimeUnit.DAYS);
        } catch (JsonProcessingException e) {
            System.err.println("Lỗi lưu Cache Redis: " + e.getMessage());
        }

        return responseList;
    }

    @Override
    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        String slug = SlugUtil.makeSlug(request.getName());

        if (categoryRepository.existsBySlug(slug)) {
            slug += "-" + System.currentTimeMillis();
        }

        Category category = Category.builder()
                .name(request.getName())
                .slug(slug)
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 0)
                .build();

        if (request.getParentId() != null) {
            Category parent = categoryRepository.findById(request.getParentId())
                    .orElseThrow(() -> new RuntimeException("Danh mục cha không tồn tại"));
            category.setParent(parent);
        }

        Category saved = categoryRepository.save(category);

        clearCacheAndSendEvent("CREATE", saved.getName());

        return mapToResponse(saved);
    }

    @Override
    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy danh mục"));

        if (!category.getName().equals(request.getName())) {
            String newSlug = SlugUtil.makeSlug(request.getName());
            if (!newSlug.equals(category.getSlug()) && categoryRepository.existsBySlug(newSlug)) {
                newSlug += "-" + System.currentTimeMillis(); // Auto fix duplicate slug
            }
            category.setName(request.getName());
            category.setSlug(newSlug);
        }

        if (request.getSortOrder() != null) category.setSortOrder(request.getSortOrder());

        if (request.getParentId() != null) {
            if (request.getParentId().equals(id)) throw new RuntimeException("Không thể chọn chính mình làm cha!");
            Category parent = categoryRepository.findById(request.getParentId())
                    .orElseThrow(() -> new RuntimeException("Danh mục cha không tồn tại"));
            category.setParent(parent);
        } else {
            category.setParent(null);
        }

        Category updated = categoryRepository.save(category);

        clearCacheAndSendEvent("UPDATE", updated.getName());

        return mapToResponse(updated);
    }

    @Override
    @Transactional
    public void deleteCategory(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Danh mục không tồn tại"));

        if (category.getChildren() != null && !category.getChildren().isEmpty()) {
            throw new RuntimeException("Không thể xóa: Danh mục này đang chứa các danh mục con!");
        }
        if (category.getCourses() != null && !category.getCourses().isEmpty()) {
            throw new RuntimeException("Không thể xóa: Đang có khóa học thuộc danh mục này!");
        }

        String name = category.getName();
        categoryRepository.delete(category);

        clearCacheAndSendEvent("DELETE", name);
    }

    private void clearCacheAndSendEvent(String action, String categoryName) {
        try {
            redisTemplate.delete(REDIS_KEY_CATEGORIES);
            System.out.println(">>> REDIS: Cleared Category Cache");
        } catch (Exception e) {
            System.err.println("⚠ Lỗi Redis (Ignored): " + e.getMessage());
        }

        try {
            String message = String.format("{\"action\":\"%s\", \"target\":\"%s\", \"service\":\"COURSE_CATEGORY\"}", action, categoryName);
            kafkaTemplate.send("course-events", message);
            System.out.println(">>> KAFKA: Sent event " + message);
        } catch (Exception e) {
            System.err.println("⚠ Lỗi Kafka (Ignored): " + e.getMessage());
        }
    }
}