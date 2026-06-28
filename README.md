# 인프라 작업 관리 시스템 (Infra Task Manager) 시스템 명세 및 아키텍처 보고서

본 문서는 'Infra Task Manager' 프로젝트의 서비스 개요, 기술 스택 선택 근거, 시스템 구성도, 데이터베이스 설계 및 API 상세 규격을 정리한 공식 시스템 아키텍처 명세서입니다.

---

## 0. 사용 방법 및 실행 방법

### 1) 실행 전제 조건 (Prerequisites)
프로젝트 실행을 위해 로컬 환경에 아래 개발 런타임이 설치되어 있어야 합니다.
* **Java**: JDK 17 이상 설치
* **Node.js**: Node.js 18 (LTS) 이상 설치
* **Docker & Docker Compose**: 로컬 데이터베이스 및 세션 저장소 컨테이너 기동용

### 2) 외부 인프라 환경 가동 (Docker Compose)
본 프로젝트는 데이터베이스(PostgreSQL) 및 분산 세션 저장소(Redis)를 터미널 명령어 한 줄로 셋업할 수 있는 `docker-compose.yml` 파일을 제공합니다. 아래 명령어를 실행하여 로컬 인프라 환경을 신속하게 가동하십시오.

```bash
# 프로젝트 루트 경로에서 Docker Compose 실행 (백그라운드 기동)
docker compose up -d
```
* **PostgreSQL**: `localhost:5432` 포트로 가동되며, 데이터베이스(`infra_task_manager`), 사용자(`postgres`), 패스워드(`password123`)가 자동 설정됩니다.
* **Redis**: `localhost:6379` 포트로 가동되며, 세션 영속화 저장소로 자동 바인딩됩니다.
* **컨테이너 중지 및 리소스 제거**:
  ```bash
  docker compose down
  ```

### 3) 서비스 실행 단계

#### 방법 A: 개별 수동 실행 (추천)
각 패키지 디렉토리로 이동하여 서비스를 개별 구동하는 방법입니다.

* **백엔드 (Spring Boot) 실행**:
  ```bash
  cd backend
  # Maven을 이용한 스프링 부트 애플리케이션 구동
  mvn spring-boot:run
  ```
  *(또는 개발 IDE(IntelliJ IDEA, Eclipse 등)에서 `com.infra.taskmanager.Application` 메인 클래스를 기동합니다.)*

* **프론트엔드 (Vite + React) 실행**:
  ```bash
  cd frontend
  # 최초 구동 시 의존성 패키지 설치
  npm install
  # 로컬 개발 서버 구동 (포트: http://localhost:5173)
  npm run dev
  ```

#### 방법 B: Monorepo 통합 실행 (Turborepo)
프로젝트 루트 경로에서 백엔드 빌드 및 프론트엔드 개발 서버를 모노레포 파이프라인으로 통합 제어합니다.
```bash
# 1. 루트 경로에서 전체 의존성 설치
npm install

# 2. 전체 프로젝트 통합 빌드 수행 (Java 컴파일 & React 빌드)
npm run build

# 3. 전체 패키지 개발 모드 가동 (프론트엔드 로컬 서버 시동)
npm run dev
```

### 4) 대시보드 로그인 및 사용 방법

1. 로컬 개발 서버 [http://localhost:5173](http://localhost:5173)로 브라우저 접속을 수행합니다.
2. 아래의 디폴트 관리자 계정 정보를 입력하여 로그인을 완료합니다.
   * **관리자 이메일**: `admin@infra.com`
   * **비밀번호**: `password123`
3. 로그인 성공 후 **Dashboard**, **Tasks**(작업 관리/수정/삭제 및 즉시 실행), **Logs**(터미널 원시 로그 관측 및 이력 모니터링) 탭을 통해 인프라 스크립트를 원격 통제할 수 있습니다.

### 5) Swagger API 명세 및 실시간 테스트
백엔드가 기동 중일 때, Swagger UI를 통해 등록된 API 명세를 웹에서 인터랙티브하게 검증하고 실시간 호출 테스트를 수행할 수 있습니다.
* **Swagger UI 주소**: [http://localhost:8080/swagger-ui/index.html](http://localhost:8080/swagger-ui/index.html)
* **테스트 방법**: API 테스트 시에는 로그인 성공 후 발급받은 JWT 토큰 값을 우측 상단 `Authorize` 버튼에 `Bearer <JWT_TOKEN>` 포맷으로 기입하고 인증(Authentication) 처리를 완료해야 합니다.

---


## 1. 서비스 개요

### 1) 무엇을 만들었는가?
**Infra Task Manager**는 분산되어 운영되는 인프라 유지보수 스크립트 및 반복적인 서버 제어 태스크를 단일 웹 대시보드에서 안전하게 통제, 모니터링, 수동 트리거 및 자동 스케줄링(Cron)할 수 있도록 돕는 **인프라 작업 자동화 관리 대시보드**입니다. 
주요 기능으로 대형 터미널 콘솔 로그 뷰어, 수동 즉시 실행 스케줄러, 실시간 작업 상태 폴링, 소셜 로그인 기반의 다중 관리자 인증 시스템을 제공합니다.

### 2) 왜 이 서비스 아키텍처를 선택(개발)했는가?
기존의 인프라 스크립트 실행 환경은 다음과 같은 치명적인 한계를 안고 있습니다:
1. **모니터링 부재**: Linux `crontab` 등으로 자동 가동되는 백그라운드 스크립트가 실행 실패 시, 관리자가 직접 터미널에 접속하여 `/var/log`나 원시 로그 파일을 일일이 확인하기 전까지는 즉각적인 대응이 불가합니다.
2. **중앙 제어 및 협업의 어려움**: 개별 서버 내에 파편화되어 작성된 유지보수용 쉘 스크립트들은 중앙에서 목록을 관리하기 어렵고, 팀원 간 스크립트 수정 및 갱신 상태를 동기화하기 어렵습니다.
3. **보안 리스크**: 인프라 스크립트 구동을 위해 모든 엔지니어에게 최상위(Root) SSH 접속 권한을 부여하는 것은 휴먼 에러 및 악의적인 조작에 따른 서비스 다운타임 유발의 주요 원인이 됩니다.

본 대시보드는 이러한 터미널 중심의 불투명한 인프라 관리 관행을 **권한 제어(Spring Security + OAuth2)가 가능한 웹 추상화 계층**으로 통합하여, 인프라 운영의 투명성, 보안성 및 편의성을 극대화하고자 기획 및 구축되었습니다.

---

## 2. 기술 스택 선택 근거

| 분류 | 선택 기술 | 비교 대상 | 선택 이유 및 장단점 분석 |
| :--- | :--- | :--- | :--- |
| **프론트엔드** | **React 18 / TypeScript / Vite / Tailwind CSS** | Vue.js, Webpack (CRA), Next.js | - **Vite**: Webpack 대비 Go 기반의 esbuild 사전 번들링 및 Native ESM을 활용하여 로컬 개발 서버 시동 속도가 획기적으로 빠름.<br>- **TypeScript**: 런타임 이전 정적 타입 검사를 통해 유지보수 작업(Task), 실행 로그(ExecutionLog) 간의 타입 안전성을 보장하고 프론트 개발 에러를 방지함.<br>- **Tailwind CSS**: 유틸리티 퍼스트 프레임워크로서 프리미엄 다크 글래스모피즘 UI를 CSS 파일 증가 없이 신속하고 통일감 있게 디자인할 수 있음. |
| **백엔드** | **Spring Boot 3.2 / Spring Security / JPA** | Node.js (Express), NestJS, Fast API | - **Spring Boot**: 멀티스레드 기반의 견고한 비동기 작업 스레드 풀(`@Async`) 구성이 우수하여, `ProcessBuilder`를 이용한 쉘 명령어 병렬 실행 및 백그라운드 리스너 관리에 탁월한 안정성을 보임.<br>- **Spring Security**: OAuth2 소셜 로그인(Google, GitHub) 표준 사양 및 보안 필터 체인을 쉽고 강력하게 구성할 수 있어 기업용 인프라 관리 백엔드의 최전방 방어선 역할을 완벽히 수행함. |
| **데이터베이스** | **PostgreSQL 16** | MySQL, MongoDB | - **PostgreSQL**: 트랜잭션의 엄격한 ACID를 준수하고, 작업(Task)과 대량의 실행 로그(Execution Log) 간 1:N 릴레이션 관계에서의 정렬 및 조인 연산에 뛰어난 쿼리 옵티마이저를 탑재함. 복합 인덱스(Composite Index) 튜닝 성능이 탁월함. |
| **세션 & 캐시** | **Redis (Spring Session Redis)** | Memcached, WAS 인메모리 세션 | - **Spring Session Redis**: 세션 클러스터링 및 분산 세션 영속화를 단 1ms 미만의 초고속 메모리 I/O로 처리하여 다중 인스턴스 환경에서도 로그인 세션을 실시간 동기화함. JWT 블랙리스트 무효화 저장소로도 탁월한 분당 조회 처리량을 보장함. |
| **빌드 도구** | **Turborepo (Monorepo)** | Lerna, Nx | - **Turborepo**: 하이브리드 워크스페이스(Java 백엔드 + Node 프론트엔드) 빌드 태스크를 병렬 제어하며, 빌드 변경점이 없을 시 **Full Turbo 캐싱(0.2초 이내 복원)**을 지원하여 로컬 개발 및 배포 파이프라인(CI/CD)의 병목을 획기적으로 개선함. |

---

## 3. 시스템 구성도 (System Architecture)

### 1) 컴포넌트 간 관계 다이어그램
전체 시스템의 구조적 계층 및 데이터 소통 흐름을 표현합니다.

```mermaid
graph TD
    Client["브라우저 (Vite + React Frontend)"]
    API_Gateway["Spring Security Filter Chain"]
    BrowserOnlyFilter["BrowserOnlyFilter (비브라우저/Postman 차단)"]
    JwtAuthFilter["JwtAuthenticationFilter (JWT 헤더 검증)"]
    Backend["Spring Boot Engine"]
    Postgres[("PostgreSQL DB (Task & Logs)")]
    Redis[("Redis (HTTP Session & Blacklist)")]

    Client -->|HTTPS / REST API| BrowserOnlyFilter
    BrowserOnlyFilter -->|통과 시| JwtAuthFilter
    JwtAuthFilter -->|인증 필터링 완료| API_Gateway
    API_Gateway --> Backend
    Backend -->|Spring Data JPA| Postgres
    Backend -->|Spring Data Redis| Redis
    
    style Client fill:#0284c7,stroke:#0369a1,stroke-width:2px,color:#fff
    style BrowserOnlyFilter fill:#b91c1c,stroke:#991b1b,stroke-width:2px,color:#fff
    style JwtAuthFilter fill:#ea580c,stroke:#c2410c,stroke-width:2px,color:#fff
    style API_Gateway fill:#eab308,stroke:#ca8a04,stroke-width:2px,color:#fff
    style Backend fill:#16a34a,stroke:#15803d,stroke-width:2px,color:#fff
    style Postgres fill:#4f46e5,stroke:#4338ca,stroke-width:2px,color:#fff
    style Redis fill:#dc2626,stroke:#b91c1c,stroke-width:2px,color:#fff
```

### 2) 요청 흐름 (Request Flow)
사용자가 소셜 로그인 완료 후 대시보드에 진입하여 비동기로 쉘 스크립트 작업을 실행하는 전체 시퀀스입니다.

```mermaid
sequenceDiagram
    autonumber
    actor User as 사용자 (Web Browser)
    participant FE as React Frontend
    participant Filter as Security Filter (Browser/JWT)
    participant BE as Spring Boot Backend
    participant Redis as Redis Cache/Session
    participant DB as PostgreSQL DB
    participant Engine as OS ProcessBuilder

    Note over User, FE: [1. 소셜 로그인 및 세션 동기화]
    User->>FE: 서비스 접속 (Google/GitHub 로그인 버튼 클릭)
    FE->>BE: OAuth2 로그인 요청 (/oauth2/authorization/...)
    BE->>User: OAuth2 로그인 페이지 제공 및 인증 성공
    BE->>Redis: 인증 정보 및 세션 객체 Redis 영속화 (Spring Session)
    BE->>FE: JWT 액세스 토큰 발급 및 리다이렉트
    FE->>FE: JWT 로컬스토리지 적재

    Note over FE, Engine: [2. 작업 실행 요청 및 비동기 스케줄링]
    User->>FE: 작업 카드 내 '즉시 실행' 클릭
    FE->>Filter: POST /api/v1/tasks/{id}/execute (Auth Bearer JWT)
    Filter->>Filter: 1) BrowserOnlyFilter: Postman/비브라우저 툴 차단 검증<br>2) JwtAuthFilter: JWT 서명 검증 & Redis 블랙리스트 체크
    Filter-->>BE: 검증 통과 (SecurityContext 세팅)
    BE->>DB: 3) setTaskRunning(id): DB 상태를 RUNNING으로 동기 갱신
    DB-->>BE: 커밋 완료
    BE->>Engine: 4) executeTaskAsync(id): OS 프로세스 비동기 실행 (ProcessBuilder)
    BE-->>FE: HTTP 202 Accepted 반환 (작업 트리거 성공)
    FE->>User: UI에 즉시 로딩 스피너 및 RUNNING 띠 활성화
    
    Note over FE, DB: [3. 백그라운드 실행 & 실시간 폴링]
    loop 1.5초 간격 실시간 모니터링
        FE->>BE: GET /api/v1/tasks (실시간 상태 폴링)
        BE->>DB: SELECT * FROM tasks
        DB-->>BE: 현재 작업 목록 데이터 반환
        BE-->>FE: HTTP 200 OK
        FE->>User: 대시보드에 진행 중 상태(RUNNING) 노출
    end
    Engine->>Engine: 쉘 스크립트 실행 완료 (STDOUT/STDERR 수집)
    Engine->>DB: INSERT INTO execution_log (SUCCESS/FAILED 기록)
    Engine->>DB: UPDATE task STATUS = ACTIVE
    Note over FE, User: 폴링을 통해 최종 SUCCESS 확인 및 터미널 콘솔 로그 자동 로드
```

---

## 4. 데이터베이스 설계 (DB Design)

### 1) ERD (Entity Relationship Diagram)
사용자(`MEMBER`), 스크립트 작업(`TASK`), 그리고 상세 구동 이력(`EXECUTION_LOG`) 간의 1:N 관계를 보여줍니다.

```mermaid
erDiagram
    MEMBER {
        Long id PK "MEMBER_ID"
        String email UK "이메일 (고유키)"
        String name "이름"
        String role "시스템 권한 (ROLE_USER, ROLE_ADMIN)"
        LocalDateTime created_at "등록일"
    }

    TASK {
        Long id PK "TASK_ID"
        String name "작업 이름"
        String description "작업 상세 설명"
        String command "실행할 OS 쉘 명령어"
        String task_status "상태 (ACTIVE, INACTIVE, RUNNING)"
        String cron_expression "자동 실행 스케줄 (Cron, 옵션)"
        LocalDateTime created_at "생성 시각"
        LocalDateTime updated_at "수정 시각"
    }

    EXECUTION_LOG {
        Long id PK "LOG_ID"
        Long task_id FK "연관 TASK ID"
        String execution_status "상태 (SUCCESS, FAILED, RUNNING)"
        Text output "원시 출력 로그 (STDOUT/STDERR)"
        String executed_by "기동자 (SYSTEM_SCHEDULER / Admin)"
        LocalDateTime executed_at "실행 완료 시각"
        Long execution_time_ms "구동 소요 시간 (ms)"
    }

    TASK ||--o{ EXECUTION_LOG : "has"
```

### 2) 테이블 정의서

#### MEMBER (사용자 정보 테이블)
| 컬럼명 | 데이터 타입 | 제약 조건 | 설명 |
| :--- | :--- | :--- | :--- |
| `id` | BIGINT | PRIMARY KEY, AUTO_INCREMENT | 멤버 기본 키 ID |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL | 사용자 식별용 이메일 |
| `name` | VARCHAR(255) | NOT NULL | 사용자 이름 |
| `role` | VARCHAR(50) | NOT NULL | 권한 등급 (`ROLE_USER`, `ROLE_ADMIN`) |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 계정 등록일 |

#### TASK (인프라 유지보수 작업 정의 테이블)
| 컬럼명 | 데이터 타입 | 제약 조건 | 설명 |
| :--- | :--- | :--- | :--- |
| `id` | BIGINT | PRIMARY KEY, AUTO_INCREMENT | 작업 기본 키 ID |
| `name` | VARCHAR(255) | NOT NULL | 작업 이름 |
| `description` | VARCHAR(500) | - | 작업 상세 설명 |
| `command` | VARCHAR(1000) | NOT NULL | 구동할 OS 쉘 명령어 |
| `task_status` | VARCHAR(50) | NOT NULL | 현재 작업 상태 (`ACTIVE`, `INACTIVE`, `RUNNING`) |
| `cron_expression` | VARCHAR(100) | - | 스케줄러 자동 실행 주기 |
| `created_at` | TIMESTAMP | - | 작업 최초 생성 시각 |
| `updated_at` | TIMESTAMP | - | 작업 상세 수정 시각 |

#### EXECUTION_LOG (작업 실행 이력 테이블)
| 컬럼명 | 데이터 타입 | 제약 조건 | 설명 |
| :--- | :--- | :--- | :--- |
| `id` | BIGINT | PRIMARY KEY, AUTO_INCREMENT | 이력 로그 기본 키 ID |
| `task_id` | BIGINT | FOREIGN KEY (TASK.id), NOT NULL | 연관된 인프라 작업 ID |
| `execution_status` | VARCHAR(50) | NOT NULL | 실행 최종 상태 (`SUCCESS`, `FAILED`, `RUNNING`) |
| `output` | TEXT | - | 터미널 원시 출력값 및 에러 로그 |
| `executed_by` | VARCHAR(255) | NOT NULL | 실행 주체 (스케줄러 또는 실행 유저 이메일) |
| `executed_at` | TIMESTAMP | - | 실행이 종료되어 로그가 쓰인 시각 |
| `execution_time_ms`| BIGINT | - | 명령어 실행 소요 시간 (밀리초) |

### 3) 인덱스 설계 및 설계 이유

작업 이력 데이터는 시간이 지남에 따라 급속도로 증가하므로, 대시보드의 실시간 응답성을 최적화하기 위해 데이터베이스 계층에 아래와 같은 특화 인덱스를 추가 설계하였습니다.

#### ① `idx_task_status_created` (TASK 테이블)
* **SQL**: `CREATE INDEX idx_task_status_created ON task (task_status, created_at DESC);`
* **설계 이유**: 대시보드 화면 및 스케줄러 배치 모듈에서는 현재 활성화되어 있거나(`ACTIVE`) 구동 중(`RUNNING`)인 태스크를 최신 등록순으로 정렬하여 표시하는 조회 조건(`WHERE task_status = 'ACTIVE' ORDER BY created_at DESC`)을 상시 수행합니다. 복합 인덱스를 구성하여 정렬(Sort) 연산의 부하를 제거합니다.

#### ② `idx_log_task_executed` (EXECUTION_LOG 테이블)
* **SQL**: `CREATE INDEX idx_log_task_executed ON execution_log (task_id, executed_at DESC);`
* **설계 이유**: 특정 작업을 조회하거나 터미널 탭에 들어갔을 때, "해당 작업의 최근 실행 이력 10건"을 신속하게 쿼리해야 합니다. (`WHERE task_id = :taskId ORDER BY executed_at DESC LIMIT 10`). 이 인덱스를 통해 로그 데이터가 수백만 건 쌓여 있어도 단 1ms 내에 타겟 로그들만 인덱스 스캔을 통해 정확하게 로드합니다.

#### ③ `idx_log_status` (EXECUTION_LOG 테이블)
* **SQL**: `CREATE INDEX idx_log_status ON execution_log (execution_status);`
* **설계 이유**: 대시보드 상단 통계 수치(최근 실패 건수 등) 조회를 위한 카운트 배치 연산(`SELECT COUNT(*) FROM execution_log WHERE execution_status = 'FAILED'`)의 풀 테이블 스캔 성능을 보완하기 위해 인덱스를 구성합니다.

---

## 5. API 설계 (API Design)

### 1) 주요 엔드포인트 목록

| HTTP Method | Path | Description | Authentication |
| :--- | :--- | :--- | :--- |
| **POST** | `/api/v1/auth/login` | 로컬 계정 관리자 로그인 및 JWT 발급 | Public |
| **POST** | `/api/v1/auth/logout` | JWT 토큰 블랙리스트(Redis) 무효화 및 로그아웃 | Admin / User |
| **GET** | `/api/v1/tasks` | 등록된 전체 인프라 작업 목록 조회 | Admin / User |
| **POST** | `/api/v1/tasks` | 신규 유지보수 작업 등록 | Admin |
| **PUT** | `/api/v1/tasks/{id}` | 특정 작업의 상세 설정 및 명령어 수정 | Admin |
| **DELETE** | `/api/v1/tasks/{id}` | 특정 작업 영구 제거 | Admin |
| **POST** | `/api/v1/tasks/{id}/execute` | 특정 작업을 즉시 비동기로 백그라운드 쉘 실행 | Admin |
| **GET** | `/api/v1/logs` | 시스템 전체 최근 실행 로그 피드 조회 | Admin / User |
| **GET** | `/api/v1/tasks/{id}/logs` | 특정 작업에 연결된 세부 실행 이력 목록 조회 | Admin / User |

---

### 2) 요청/응답 예시

#### 예시 ①: 신규 인프라 작업 생성 (POST `/api/v1/tasks`)
* **Request Headers**:
  ```http
  POST /api/v1/tasks HTTP/1.1
  Host: localhost:8080
  Content-Type: application/json
  Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
  ```
* **Request Body (JSON)**:
  ```json
  {
    "name": "Docker 이미지 캐시 대형 리소스 정리",
    "description": "서버 디스크의 여유 용량을 확보하기 위해 24시간 이상 사용되지 않은 대형 캐시 이미지를 자동 정리합니다.",
    "command": "docker system prune -af --volumes",
    "cronExpression": "0 0 4 * * ?",
    "taskStatus": "ACTIVE"
  }
  ```
* **Response Headers**:
  ```http
  HTTP/1.1 210 Created
  Content-Type: application/json;charset=UTF-8
  ```
* **Response Body (JSON)**:
  ```json
  {
    "id": 204,
    "name": "Docker 이미지 캐시 대형 리소스 정리",
    "description": "서버 디스크의 여유 용량을 확보하기 위해 24시간 이상 사용되지 않은 대형 캐시 이미지를 자동 정리합니다.",
    "command": "docker system prune -af --volumes",
    "taskStatus": "ACTIVE",
    "cronExpression": "0 0 4 * * ?",
    "createdAt": "2026-06-27T22:20:00",
    "updatedAt": "2026-06-27T22:20:00"
  }
  ```

#### 예시 ②: 특정 작업 즉시 비동기 실행 트리거 (POST `/api/v1/tasks/204/execute`)
* **Request Headers**:
  ```http
  POST /api/v1/tasks/204/execute HTTP/1.1
  Host: localhost:8080
  Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
  ```
* **Response Headers**:
  ```http
  HTTP/1.1 202 Accepted
  Content-Type: text/plain;charset=UTF-8
  ```
* **Response Body (Text)**:
  ```text
  작업 실행이 비동기적으로 트리거되었습니다. ID: 204
  ```
