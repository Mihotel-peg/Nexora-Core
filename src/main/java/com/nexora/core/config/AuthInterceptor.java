package com.nexora.core.config;

import com.nexora.core.common.ApiResponse;
import com.nexora.core.common.BizException;
import com.nexora.core.user.SessionService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 登录拦截器：解析 {@code Authorization: Bearer <token>}，把 userId 写入请求属性。
 *
 * <p>控制器随后可用 {@code @RequestAttribute("userId") Long userId} 直接拿到当前用户，
 * 无需重复解析令牌。</p>
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    public static final String ATTR_USER_ID = "userId";

    private final SessionService sessionService;
    private final ObjectMapper objectMapper;

    public AuthInterceptor(SessionService sessionService, ObjectMapper objectMapper) {
        this.sessionService = sessionService;
        this.objectMapper = objectMapper;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String header = request.getHeader("Authorization");
        String token = null;
        if (header != null && header.startsWith("Bearer ")) {
            token = header.substring(7).trim();
        }

        Long userId = sessionService.resolveUserId(token);
        if (userId == null) {
            writeUnauthorized(response);
            return false;
        }
        request.setAttribute(ATTR_USER_ID, userId);
        return true;
    }

    /** 直接写出 200 + code=401，前端据此跳转登录页 */
    private void writeUnauthorized(HttpServletResponse response) throws Exception {
        BizException ex = BizException.unauthorized();
        response.setStatus(200);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(objectMapper.writeValueAsString(ApiResponse.fail(ex.getCode(), ex.getMessage())));
    }
}
