package com.ausbank.controller;

import com.ausbank.model.Notification;
import com.ausbank.service.BankingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final BankingService bankingService;

    @GetMapping
    public List<Notification> getNotifications(@RequestParam String customerId) {
        return bankingService.getNotifications(customerId);
    }

    @PatchMapping("/{id}/read")
    public Notification markRead(@PathVariable String id) {
        return bankingService.markRead(id);
    }

    @PatchMapping("/read-all")
    public Map<String, Object> markAllRead(@RequestParam String customerId) {
        return bankingService.markAllRead(customerId);
    }
}
