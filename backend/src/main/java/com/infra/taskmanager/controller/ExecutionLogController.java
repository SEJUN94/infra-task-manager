package com.infra.taskmanager.controller;

import com.infra.taskmanager.entity.ExecutionLog;
import com.infra.taskmanager.service.ExecutionLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ExecutionLogController {

    private final ExecutionLogService executionLogService;

    // 특정 작업에 종속된 실행 이력 목록 조회
    @GetMapping("/tasks/{taskId}/logs")
    public ResponseEntity<List<ExecutionLog>> getLogsByTaskId(@PathVariable Long taskId) {
        return ResponseEntity.ok(executionLogService.getLogsByTaskId(taskId));
    }

    // 전체 시스템의 최근 실행 로그 목록 조회
    @GetMapping("/logs")
    public ResponseEntity<List<ExecutionLog>> getAllLogs() {
        return ResponseEntity.ok(executionLogService.getAllLogs());
    }
}
