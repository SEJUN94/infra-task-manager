# 1단계: 빌드 스테이지
FROM maven:3.8.8-openjdk-17 AS builder
WORKDIR /app
COPY pom.xml .
# 종속성 먼저 다운로드하여 캐싱 활성화
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn package -DskipTests -B

# 2단계: 실행 스테이지
FROM openjdk:17.0.1-jdk-slim
WORKDIR /app
COPY --from=builder /app/target/infra-task-manager-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8080
ENV SPRING_PROFILES_ACTIVE=prod
ENTRYPOINT ["java", "-jar", "app.jar"]
