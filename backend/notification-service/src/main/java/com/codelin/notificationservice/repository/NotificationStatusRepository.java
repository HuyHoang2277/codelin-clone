package com.codelin.notificationservice.repository;

import com.codelin.notificationservice.entity.NotificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface NotificationStatusRepository extends JpaRepository<NotificationStatus, Long> {
    Optional<NotificationStatus> findByUserIdAndNotificationId(Long userId, Long notificationId);
}