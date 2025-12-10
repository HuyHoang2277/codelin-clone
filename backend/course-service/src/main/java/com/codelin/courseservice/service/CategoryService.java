package com.codelin.courseservice.service;

import com.codelin.courseservice.dto.CategoryRequest;
import com.codelin.courseservice.dto.CategoryResponse;

import java.util.List;

public interface CategoryService {
    List<CategoryResponse> getAllCategories();
    CategoryResponse createCategory(CategoryRequest request);
    CategoryResponse updateCategory(Long id, CategoryRequest request);
    void deleteCategory(Long id);
}