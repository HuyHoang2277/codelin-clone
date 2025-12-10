package com.codelin.courseservice.dto;

import lombok.Builder;
import lombok.Data;

import java.io.Serializable;

@Data
@Builder
public class CategoryResponse implements Serializable {
    private Long id;
    private String name;
    private String slug;
    private Integer sortOrder;

    private Long parentId;
    private String parentName;
}