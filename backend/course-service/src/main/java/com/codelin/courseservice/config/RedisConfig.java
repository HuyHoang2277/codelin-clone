package com.codelin.courseservice.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;

@Configuration
@EnableCaching
public class RedisConfig {

    // Đọc giá trị từ application.yml (mặc định 1 giờ nếu không tìm thấy)
    @Value("${spring.data.redis.time-to-live:1h}")
    private String timeToLiveStr;

    @Bean
    public RedisCacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        Duration ttl = parseDuration(timeToLiveStr);

        RedisCacheConfiguration config = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(ttl)
                .disableCachingNullValues()
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(new GenericJackson2JsonRedisSerializer()));

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(config)
                .build();
    }

    @Bean
    public RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory connectionFactory) {
        RedisTemplate<String, Object> template = new RedisTemplate<>();
        template.setConnectionFactory(connectionFactory);

        template.setKeySerializer(new StringRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());

        GenericJackson2JsonRedisSerializer jsonSerializer = new GenericJackson2JsonRedisSerializer();

        template.setValueSerializer(jsonSerializer);
        template.setHashValueSerializer(jsonSerializer);

        template.afterPropertiesSet();
        return template;
    }

    private Duration parseDuration(String ttlStr) {
        if (ttlStr == null || ttlStr.isEmpty()) return Duration.ofHours(1);
        String lower = ttlStr.toLowerCase();
        try {
            if (lower.endsWith("s")) return Duration.ofSeconds(Long.parseLong(lower.replace("s", "")));
            if (lower.endsWith("m")) return Duration.ofMinutes(Long.parseLong(lower.replace("m", "")));
            if (lower.endsWith("h")) return Duration.ofHours(Long.parseLong(lower.replace("h", "")));
            if (lower.endsWith("d")) return Duration.ofDays(Long.parseLong(lower.replace("d", "")));
            return Duration.ofSeconds(Long.parseLong(lower));
        } catch (NumberFormatException e) {
            return Duration.ofHours(1);
        }
    }
}