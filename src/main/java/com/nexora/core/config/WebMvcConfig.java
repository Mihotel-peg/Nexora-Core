package com.nexora.core.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Spring MVC 配置：注册登录拦截器。
 *
 * <p>放行规则：</p>
 * <ul>
 *   <li>{@code /api/auth/**} —— 注册、登录、找回密码等公开接口</li>
 *   <li>{@code /api/public/**} —— 招聘等公开信息</li>
 *   <li>静态资源（index.html / css / js / 图片）</li>
 * </ul>
 * <p>其余 {@code /api/**} 一律要求有效令牌。</p>
 */
@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;

    public WebMvcConfig(AuthInterceptor authInterceptor) {
        this.authInterceptor = authInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns(
                        "/api/auth/**",
                        "/api/public/**"
                );
    }
}
