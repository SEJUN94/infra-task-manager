package com.infra.taskmanager.config;

import com.infra.taskmanager.entity.Task;
import com.infra.taskmanager.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DatabaseSeeder implements CommandLineRunner {

    private final TaskRepository taskRepository;

    @Override
    public void run(String... args) throws Exception {
        // 데이터베이스 시작 시 tasks 테이블이 비어있다면 초기 데모 데이터를 자동으로 등록합니다.
        if (taskRepository.count() == 0) {
            System.out.println("[백엔드 DB 초기화] 데모 인프라 작업 데이터가 비어있어 기초 시드 데이터를 등록합니다.");

            Task task1 = Task.builder()
                    .name("Docker 컨테이너 리소스 정리")
                    .description("사용하지 않는 컨테이너, 네트워크, 이미지 및 볼륨을 일괄 정리하여 디스크 여유 용량을 확보합니다.")
                    .command("docker system prune -af --volumes")
                    .taskStatus(Task.TaskStatus.ACTIVE)
                    .cronExpression("0 0 4 * * ?")
                    .build();

            Task task2 = Task.builder()
                    .name("Linux 서버 임시 로그 삭제")
                    .description("/tmp 디렉토리의 7일 이상 된 미사용 로그 파일을 자동 삭제합니다.")
                    .command("find /tmp -type f -name '*.log' -mtime +7 -delete")
                    .taskStatus(Task.TaskStatus.ACTIVE)
                    .cronExpression("0 0 3 * * ?")
                    .build();

            Task task3 = Task.builder()
                    .name("Nginx 캐시 디렉토리 클리어")
                    .description("캐시 디렉토리 내부의 모든 임시 버퍼 데이터를 소거합니다.")
                    .command("rm -rf /var/cache/nginx/*")
                    .taskStatus(Task.TaskStatus.INACTIVE)
                    .cronExpression("Manual Only")
                    .build();

            taskRepository.save(task1);
            taskRepository.save(task2);
            taskRepository.save(task3);

            System.out.println("[백엔드 DB 초기화] 데모 데이터 3건 저장 완료.");
        }
    }
}
