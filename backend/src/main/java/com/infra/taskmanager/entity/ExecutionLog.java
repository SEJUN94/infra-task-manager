package com.infra.taskmanager.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "execution_logs", indexes = {
    @Index(name = "idx_log_task_executed", columnList = "task_id, executed_at"),
    @Index(name = "idx_log_status", columnList = "execution_status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExecutionLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_id", nullable = false)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Task task;

    @com.fasterxml.jackson.annotation.JsonProperty("taskId")
    public Long getTaskId() {
        return task != null ? task.getId() : null;
    }

    @com.fasterxml.jackson.annotation.JsonProperty("taskName")
    public String getTaskName() {
        return task != null ? task.getName() : null;
    }


    @Enumerated(EnumType.STRING)
    @Column(name = "execution_status", nullable = false)
    private ExecutionStatus executionStatus; // SUCCESS, FAILED, RUNNING

    @Column(columnDefinition = "TEXT")
    private String output; // 명령어 실행 출력 결과 및 에러 정보

    @Column(name = "executed_by", nullable = false)
    private String executedBy; // 실행자 (System 스케줄러 혹은 사용자 이메일)

    @Column(name = "executed_at", nullable = false)
    private LocalDateTime executedAt;

    @Column(name = "execution_time_ms")
    private Long executionTimeMs; // 소요 시간 (밀리초)

    @PrePersist
    protected void onCreate() {
        executedAt = LocalDateTime.now();
    }

    public enum ExecutionStatus {
        SUCCESS, FAILED, RUNNING
    }
}
