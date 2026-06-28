package com.infra.taskmanager.repository;

import com.infra.taskmanager.entity.ExecutionLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExecutionLogRepository extends JpaRepository<ExecutionLog, Long> {
    @org.springframework.data.jpa.repository.Query("SELECT e FROM ExecutionLog e WHERE e.task.id = :taskId ORDER BY e.executedAt DESC")
    List<ExecutionLog> findByTaskIdOrderByExecutedAtDesc(@org.springframework.data.repository.query.Param("taskId") Long taskId);

    List<ExecutionLog> findAllByOrderByExecutedAtDesc();
}
