package com.infra.taskmanager.service;

import com.infra.taskmanager.entity.ExecutionLog;
import com.infra.taskmanager.entity.Task;
import com.infra.taskmanager.repository.ExecutionLogRepository;
import com.infra.taskmanager.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepository;
    private final ExecutionLogRepository executionLogRepository;

    @Transactional(readOnly = true)
    public List<Task> getAllTasks() {
        return taskRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public Task getTaskById(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 작업을 찾을 수 없습니다. ID: " + id));
    }

    @Transactional
    public Task createTask(Task task) {
        task.setTaskStatus(Task.TaskStatus.ACTIVE);
        return taskRepository.save(task);
    }

    @Transactional
    public Task updateTask(Long id, Task taskDetails) {
        Task task = getTaskById(id);
        task.setName(taskDetails.getName());
        task.setDescription(taskDetails.getDescription());
        task.setCommand(taskDetails.getCommand());
        task.setCronExpression(taskDetails.getCronExpression());
        if (taskDetails.getTaskStatus() != null) {
            task.setTaskStatus(taskDetails.getTaskStatus());
        }
        return taskRepository.save(task);
    }

    @Transactional
    public void deleteTask(Long id) {
        Task task = getTaskById(id);
        taskRepository.delete(task);
    }

    @Transactional
    public void setTaskRunning(Long id) {
        Task task = getTaskById(id);
        task.setTaskStatus(Task.TaskStatus.RUNNING);
        taskRepository.saveAndFlush(task);
    }

    // 비동기 쉘 명령어 실행 메서드
    @Async
    @Transactional
    public void executeTaskAsync(Long taskId, String executedBy) {
        Task task = taskRepository.findById(taskId).orElse(null);
        if (task == null) {
            return;
        }

        long startTime = System.currentTimeMillis();
        StringBuilder outputBuilder = new StringBuilder();
        ExecutionLog.ExecutionStatus status = ExecutionLog.ExecutionStatus.SUCCESS;

        try {
            String os = System.getProperty("os.name").toLowerCase();
            Process process;
            
            // OS 환경에 따라 실행 프로세스 분기 (Windows PowerShell / Linux sh)
            if (os.contains("win")) {
                process = new ProcessBuilder("powershell.exe", "-Command", task.getCommand()).start();
            } else {
                process = new ProcessBuilder("sh", "-c", task.getCommand()).start();
            }

            // 출력 로그 스트림 리더 설정
            BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream(), "UTF-8"));
            BufferedReader errorReader = new BufferedReader(new InputStreamReader(process.getErrorStream(), "UTF-8"));

            String line;
            outputBuilder.append("[실행 로그]\n");
            while ((line = reader.readLine()) != null) {
                outputBuilder.append(line).append("\n");
            }

            StringBuilder errorBuilder = new StringBuilder();
            while ((line = errorReader.readLine()) != null) {
                errorBuilder.append(line).append("\n");
            }

            int exitCode = process.waitFor();
            if (exitCode != 0) {
                status = ExecutionLog.ExecutionStatus.FAILED;
                outputBuilder.append("\n[에러 출력 (Exit Code: ").append(exitCode).append(")]\n").append(errorBuilder);
            }

        } catch (Exception e) {
            status = ExecutionLog.ExecutionStatus.FAILED;
            outputBuilder.append("\n[시스템 예외 발생]\n").append(e.getMessage());
        } finally {
            // 작업 상태를 다시 ACTIVE로 복원
            task.setTaskStatus(Task.TaskStatus.ACTIVE);
            taskRepository.save(task);

            long executionTimeMs = System.currentTimeMillis() - startTime;

            // 실행 결과 로그 저장
            ExecutionLog log = ExecutionLog.builder()
                    .task(task)
                    .executionStatus(status)
                    .output(outputBuilder.toString())
                    .executedBy(executedBy)
                    .executionTimeMs(executionTimeMs)
                    .build();
            executionLogRepository.save(log);
        }
    }
}
