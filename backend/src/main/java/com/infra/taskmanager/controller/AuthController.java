package com.infra.taskmanager.controller;

import com.infra.taskmanager.config.JwtUtils;
import com.infra.taskmanager.entity.Member;
import com.infra.taskmanager.repository.MemberRepository;
import lombok.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final JwtUtils jwtUtils;
    private final MemberRepository memberRepository;
    private final org.springframework.data.redis.core.StringRedisTemplate redisTemplate;

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        System.out.println("[백엔드 로그인 요청 수신] 이메일: " + request.getEmail());

        // 로컬 테스트용 간편 검증 (이메일 불문, 패스워드가 password123 인 경우 성공)
        if ("password123".equals(request.getPassword())) {
            String email = request.getEmail();
            
            // DB에 해당 사용자 정보 확인 후 등록 (실제 JPA 쿼리 확인용)
            Optional<Member> memberOptional = memberRepository.findByEmail(email);
            Member member;
            if (memberOptional.isPresent()) {
                member = memberOptional.get();
            } else {
                member = Member.builder()
                        .email(email)
                        .name(email.split("@")[0]) // 이메일 앞부분을 이름으로 설정
                        .role("ROLE_ADMIN") // 로컬 로그인 시 관리자 권한 부여
                        .build();
                memberRepository.save(member);
                System.out.println("[백엔드 DB 신규 멤버 등록] " + email);
            }

            // 진짜 JWT 토큰 생성 (백엔드 대칭키 서명 완료)
            String jwtToken = jwtUtils.generateToken(member.getEmail(), member.getRole());
            
            System.out.println("[백엔드 JWT 토큰 발급 성공] 발급 대상: " + email);
            
            return ResponseEntity.ok(new LoginResponse(jwtToken, member.getEmail(), member.getName(), member.getRole()));
        }

        System.out.println("[백엔드 로그인 실패] 잘못된 패스워드 입력");
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("로그인 정보가 올바르지 않습니다. (비밀번호: password123)");
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestHeader("Authorization") String authHeader) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            // Redis 블랙리스트에 JWT 토큰 등록 (24시간 만료)
            redisTemplate.opsForValue().set("blacklist:" + token, "true", 24, java.util.concurrent.TimeUnit.HOURS);
            System.out.println("[백엔드 로그아웃 처리] JWT 블랙리스트 등록 (Redis): " + token);
            return ResponseEntity.ok("성공적으로 로그아웃되었습니다.");
        }
        return ResponseEntity.badRequest().body("유효하지 않은 요청입니다.");
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LoginRequest {
        private String email;
        private String password;
    }

    @Getter
    @AllArgsConstructor
    public static class LoginResponse {
        private String token;
        private String email;
        private String name;
        private String role;
    }
}
