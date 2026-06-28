package com.infra.taskmanager;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling // 크론 스케줄링을 활성화하여 주기적 인프라 작업 실행 지원
@EnableAsync      // 비동기 실행(@Async)을 활성화하여 쉘 명령어의 백그라운드 구동 보장
public class InfraTaskManagerApplication {
    public static void main(String[] args) {
        SpringApplication.run(InfraTaskManagerApplication.class, args);
    }
}
