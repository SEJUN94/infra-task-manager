package com.infra.taskmanager.controller;

import com.infra.taskmanager.entity.Task;
import com.infra.taskmanager.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    // 1. 전체 인프라 작업 목록 조회
    @GetMapping
    public ResponseEntity<List<Task>> getAllTasks() {
        return ResponseEntity.ok(taskService.getAllTasks());
    }

    // 2. 특정 작업 상세 정의 조회
    @GetMapping("/{id}")
    public ResponseEntity<Task> getTaskById(@PathVariable Long id) {
        return ResponseEntity.ok(taskService.getTaskById(id));
    }

    // 3. 신규 인프라 작업 생성
    @PostMapping
    public ResponseEntity<Task> createTask(@RequestBody Task task) {
        Task created = taskService.createTask(task);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // 4. 특정 작업 상세 설정 수정
    @PutMapping("/{id}")
    public ResponseEntity<Task> updateTask(@PathVariable Long id, @RequestBody Task taskDetails) {
        return ResponseEntity.ok(taskService.updateTask(id, taskDetails));
    }

    // 5. 특정 작업 제거
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTask(@PathVariable Long id) {
        taskService.deleteTask(id);
        return ResponseEntity.noContent().build();
    }

    // 6. 특정 작업 즉시 수동 실행 (비동기 트리거)
    @PostMapping("/{id}/execute")
    public ResponseEntity<String> executeTask(@PathVariable Long id, Principal principal) {
        String executedBy = (principal != null) ? principal.getName() : "anonymous_user";
        taskService.setTaskRunning(id); // 동기식으로 상태를 즉시 RUNNING으로 변경
        taskService.executeTaskAsync(id, executedBy); // 비동기로 실제 명령어 실행
        return ResponseEntity.accepted().body("작업 실행이 비동기적으로 트리거되었습니다. ID: " + id);
    }
}
