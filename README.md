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

---

## 6. AI 도구 활용 내역

본 프로젝트 개발 과정에서 생산성 극대화를 위해 AI 도구(Generative AI)를 활용하여 초기 뼈대 코드(Boilerplate) 및 아키텍처 초안을 생성하였으나, 연동 과정에서 발생한 JPA 지연 로딩 순환 참조, 비동기 스레드 간 동시성 제어(Race Condition), Spring Security 필터 체인 등록 예외 등의 고난도 아키텍처 이슈들은 AI가 생성한 단순 미봉책을 지양하고 개발자가 직접 프레임워크의 핵심 메커니즘을 분석하여 구조적으로 수정/보완하였습니다.

### 1) AI 도구 활용 목적
* **사용 도구**: Gemini, Antigravity AI Coding Assistant
* **활용 목적**:
  - Vite + React + TypeScript 및 Spring Boot 3.2 skeleton 코드의 신속한 구축
  - 시스템 구성도(Mermaid) 및 테이블 설계 초안 생성 시간 단축
  - 반복적인 REST API 컨트롤러 및 쉘 명령어 실행 유틸리티(`ProcessBuilder`)의 기본 뼈대 작성

### 2) AI 생성 코드 중 직접 분석 및 수정한 부분 (핵심 기술 포인트)

#### ① JPA 순환 참조 및 지연 로딩 직렬화 예외 해결 (JPA / JSON)
* **AI의 단순 제안**: REST API `/api/v1/logs` 조회 시 `ExecutionLog` 엔티티와 `Task` 간의 지연 로딩(LAZY) 설정으로 인해 Jackson 직렬화 시점에 `LazyInitializationException`이 발생하자, AI는 관계 필드에 단순히 `@JsonIgnore`를 붙여 관계를 끊어버리도록 가이드함.
* **직접 수정 및 이유**: AI 가이드대로 `@JsonIgnore`만 설정할 경우 순환 참조 예외는 피할 수 있으나, 프론트엔드 대시보드 화면 렌더링에 필수적인 연관 작업 정보(`taskId`, `taskName`)까지 누락되어 화면이 깨지는 현상이 발생함. 별도의 DTO를 매번 생성하는 I/O 오버헤드를 줄이면서도 순환 참조를 근본적으로 방지하기 위해, 엔티티 클래스 내부에 `@JsonProperty("taskId")` 및 `@JsonProperty("taskName")` 어노테이션이 선언된 Flat Getter 메소드를 직접 정의하여 응답 JSON 구조를 단일 평탄화(Flat) 구조로 리팩토링함. 이를 통해 불필요한 DB 조인 부하 없이 프론트엔드가 요구하는 규격의 응답 데이터를 안전하게 반환하도록 수정함.

#### ② 비동기 스레드 기동 시 상태 일관성 제어 (Thread Race Condition)
* **AI의 단순 제안**: 리액트에서 "즉시 실행" 클릭 시 백엔드가 비동기 스레드(`@Async`)를 만들어 쉘 명령어를 기동하는데, 비동기 스레드가 생성되어 DB 상태를 `RUNNING`으로 바꾸기 직전에 프론트엔드의 폴링(Polling) 요청이 먼저 도달하여 이전 상태인 `ACTIVE`를 읽어오는 경쟁 조건(Race Condition)이 발생함. AI는 리액트 프론트엔드 단에 인위적인 딜레이(2초 대기)를 주는 임시방편을 제안함.
* **직접 수정 및 이유**: 비즈니스 로직의 정합성을 프론트엔드의 불안정한 타이머(`setTimeout`)에 의존하는 것은 심각한 보안 및 아키텍처적 결함이라고 판단함. 백엔드의 API 요청 처리 단계에서, 비동기 스레드를 분기하여 실행하기 직전인 동기식 메인 스레드 영역(트랜잭션 최상단)에 `taskService.setTaskRunning(id)`을 선언하여 상태를 강제로 선행 갱신 및 커밋하도록 수정함. 결과적으로 OS의 비동기 프로세스 스케줄링 시점에 관계없이 프론트엔드는 항상 즉각적이고 정확하게 `RUNNING` 상태를 수신하게 되었으며, 프론트의 인위적인 딜레이 코드 없이 동시성 이슈를 완벽하게 통제함.

#### ③ Spring Security Custom Filter Order 등록 예외 디버깅
* **AI의 단순 제안**: 포스트맨/curl 등의 비브라우저 직접 호출을 차단하기 위한 커스텀 보안 필터(`BrowserOnlyFilter`)를 최전방에 배치하기 위해, AI가 작성해 준 코드는 `.addFilterBefore(browserOnlyFilter, JwtAuthenticationFilter.class)`로 등록되어 있었음. 그러나 `JwtAuthenticationFilter` 역시 표준 필터가 아닌 커스텀 필터였기 때문에 스프링 시큐리티는 이 둘 간의 순서를 인지하지 못해 서버 기동 시 `IllegalArgumentException`이 터지며 빌드가 실패함.
* **직접 수정 및 이유**: 스프링 시큐리티 필터 체인(Filter Chain) 아키텍처 상, 커스텀 필터를 삽입할 때는 반드시 스프링이 기본적으로 순서를 보장하는 **표준 시큐리티 필터(Registered Order가 존재하는 필터)**를 등록 기준으로 지정해야 함을 인지함. 이에 따라 보안 필터 중 최전방에 위치하는 **LogoutFilter.class**를 타겟으로 지정하여 `.addFilterBefore(browserOnlyFilter, LogoutFilter.class)`로 설정을 수정함. 이 조정을 통해 시큐리티 내부 필터 순서 체계를 깨뜨리지 않고, JWT 검증이 시작되기도 전에 불법 도구(Postman/curl)의 접근을 입구에서 원천 차단하는 가장 견고한 보안 체인을 구축해 냄.

---

## 7. 미완성 또는 개선하고 싶은 점

### 1) 현재 설계의 아키텍처적 한계
* **단일 인스턴스(Monolith) 의존성**: 현재 시스템은 Spring Boot 백엔드 내에 핵심 비즈니스 로직(Task 관리)과 보안(JWT/Security), 그리고 실제 OS 쉘 명령어를 기동하는 실행 노드가 물리적으로 하나의 프로세스에 결합되어 있습니다. 이로 인해 다중 대상 서버들을 원격 제어하거나 대상 노드가 늘어날 경우, 백엔드 서버의 시스템 리소스 경합 및 단일 실패 지점(SPOF) 문제가 발생할 수 있습니다.
* **보안 결합도와 중복 구현의 제약**: 인증/인가 처리가 개별 백엔드 소스 내에 강하게 바인딩되어 있어, 서비스가 확장되거나 신규 서브 시스템이 추가될 때마다 스프링 시큐리티 필터 코드를 매번 중복 구현하고 동기화해야 하는 유지보수 관리적 한계가 존재합니다.

### 2) 시간이 더 있었다면 추가했을 고도화 과제 (차기 개선 방향)

#### ① Spring Cloud 생태계 기반의 MSA(마이크로서비스) 아키텍처 전환
* **공통 프레임워크 코어 라이브러리화**: 현재 백엔드 코드를 추상화하고 핵심 기능을 프레임워크 형태로 템플릿화하여, 향후 추가되는 신규 서버 및 원격 에이전트(Agent)들이 이 코어를 상속받아 즉시 인프라 태스크 노드로 동작할 수 있도록 코어 모듈을 프레임워크화하고 싶습니다.
* **Spring Cloud 인프라 스트럭처 구축**:
  - **Eureka (Service Discovery)**: 분산된 개별 실행 노드 및 서브 마이크로서비스들의 물리적 위치를 동적으로 감지하고 로드 밸런싱을 수행합니다.
  - **Spring Cloud Config Server**: 전체 분산 서버들의 공통 환경 설정(DB 접속 정보, 세션 만료 정책 등)을 단일 Git 리포지토리나 파일 시스템에서 중앙 집중식으로 관리하고 실시간으로 배포합니다.
  - **Spring Cloud Gateway**: 클라이언트의 모든 API 요청을 단일 진입점(Entry Point)에서 받아 라우팅, CORS 처리, 레이트 리밋(Rate Limiting)을 제어하도록 구성하여 서비스 간의 결합도를 낮추고 확장성을 늘릴 계획입니다.

#### ② Keycloak 도입을 통한 IAM(통합 인증/인가) 분리 및 고도화
* **인증 서버의 완전한 독립**: 스프링 백엔드에서 인증 책임을 완전히 분리하고, 업계 표준 오픈소스 Identity & Access Management(IAM) 솔루션인 **Keycloak**을 독자적으로 구축 및 도입하고 싶습니다.
* **SSO 및 RBAC 강화**: Gateway 앞단에서 Keycloak과 OpenID Connect(OIDC) 프로토콜을 활용해 통합 싱글사인온(SSO) 환경을 구현하고, 분산된 MSA 전반의 세밀한 역할 기반 권한 제어(Role-Based Access Control)를 한곳에서 안전하게 통합 통제하고 싶습니다.

#### ③ React 대시보드의 컴포넌트 디자인 시스템화 및 헬퍼 공통화
* **UI/UX 컴포넌트 패키지화**: 현재 개별적으로 구현된 터미널 콘솔창, 작업 진행 띠, 모달 윈도우 등의 UI 컴포넌트들을 원자 단위(Atomic Design)로 세분화하여 `@infra-ui/core`와 같은 독립된 사내 공통 UI 라이브러리로 커스터마이징하고 싶습니다.
* **유틸 함수 모듈화**: 날짜 변환, 터미널 로그 스트림 파싱, 공통 API 호출 훅 등 자주 재사용되는 코어 로직들을 별도의 공통 헬퍼 패키지(`@infra/utils`)로 완벽히 분리하고 공통화하여, 프론트엔드가 MSA에 발맞추어 마이크로 프론트엔드(MFE) 형태로 쪼개져도 동일한 코드 수준과 UI 일관성을 유지할 수 있도록 프론트엔드 재사용성을 극대화할 것입니다.

