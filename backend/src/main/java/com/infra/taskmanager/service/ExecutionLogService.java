package com.infra.taskmanager.service;

import com.infra.taskmanager.entity.ExecutionLog;
import com.infra.taskmanager.repository.ExecutionLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ExecutionLogService {

    private final ExecutionLogRepository executionLogRepository;

    @Transactional(readOnly = true)
    public List<ExecutionLog> getLogsByTaskId(Long taskId) {
        return executionLogRepository.findByTaskIdOrderByExecutedAtDesc(taskId);
    }

    @Transactional(readOnly = true)
    public List<ExecutionLog> getAllLogs() {
        return executionLogRepository.findAllByOrderByExecutedAtDesc();
    }
}
