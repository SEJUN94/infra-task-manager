package com.infra.taskmanager.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@Component
public class BrowserOnlyFilter extends OncePerRequestFilter {

    // 차단할 클라이언트 도구/스크립트 라이브러리 User-Agent 블랙리스트 키워드
    private static final List<String> BLACKLISTED_AGENTS = Arrays.asList(
            "postmanruntime",
            "curl",
            "wget",
            "python-urllib",
            "python-requests",
            "apache-httpclient",
            "http.client",
            "go-http-client",
            "okhttp",
            "http-client"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // 1. CORS 사전 검사(OPTIONS 요청)는 필터링 없이 무조건 통과
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();

        // 2. Swagger UI 및 API Docs 관련 주소는 Swagger 테스트가 가능하도록 예외 허용
        if (path.startsWith("/swagger-ui") || path.startsWith("/v3/api-docs") || path.contains("swagger-ui.html")) {
            filterChain.doFilter(request, response);
            return;
        }

        String userAgent = request.getHeader("User-Agent");


        // 4. User-Agent 헤더가 누락되었거나 공백인 비정상적인 직접 호출 차단
        if (userAgent == null || userAgent.trim().isEmpty()) {
            sendErrorResponse(response, HttpStatus.BAD_REQUEST, "Direct API requests with missing User-Agent header are restricted.");
            return;
        }

        String userAgentLower = userAgent.toLowerCase();

        // 5. 블랙리스트 클라이언트/개발 도구 차단
        for (String blacklisted : BLACKLISTED_AGENTS) {
            if (userAgentLower.contains(blacklisted)) {
                sendErrorResponse(response, HttpStatus.FORBIDDEN, "API requests from developer tools (like Postman/curl) are blocked.");
                return;
            }
        }

        // 6. 브라우저 AJAX/Fetch 요청 검증 (Sec-Fetch-Mode 헤더 활용)
        // 브라우저 내부에서 리액트 웹앱이나 Swagger UI를 통해 전송되는 API 호출은 Sec-Fetch-Mode 헤더가 반드시 세팅됩니다.
        // 포스트맨이나 curl의 직접 호출은 이 헤더가 누락되므로 이를 2차 보안 장치로 검증합니다.
        // 단, 백엔드 로그인 엔드포인트(/api/v1/auth/login) 이외의 서비스 API 호출에만 엄밀히 적용하여 인증 단계의 유연성을 확보합니다.
        if (path.startsWith("/api/v1/tasks") || path.startsWith("/api/v1/logs")) {
            String fetchMode = request.getHeader("Sec-Fetch-Mode");
            if (fetchMode == null || fetchMode.trim().isEmpty()) {
                sendErrorResponse(response, HttpStatus.FORBIDDEN, "Access denied. Request must originate from a secure web browser environment.");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private void sendErrorResponse(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(String.format(
                "{\"status\": %d, \"error\": \"%s\", \"message\": \"%s\"}",
                status.value(),
                status.getReasonPhrase(),
                message
        ));
    }
}
