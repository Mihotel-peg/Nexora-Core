package com.nexora.core.recruit;

import com.nexora.core.common.ApiResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * “加入我们”公开接口。
 *
 * <p>按需求：校园招聘与社会招聘两个模块都可点进去，但内容统一提示
 * “暂未开启，敬请期待”。这里把状态放在后端，前端只做展示，
 * 后续开启时改这一处即可。</p>
 */
@RestController
@RequestMapping("/api/public/recruitment")
public class RecruitmentController {

    @GetMapping
    public ApiResponse<RecruitmentView> overview() {
        Map<String, Module> modules = new LinkedHashMap<>();
        modules.put("campus", new Module(
                "校园招聘",
                "面向 2026 届本硕博毕业生，寻找愿意一起重写银行体验的同路人。",
                false,
                "暂未开启，敬请期待",
                List.of("技术研发", "产品设计", "风险建模")
        ));
        modules.put("social", new Module(
                "社会招聘",
                "面向有经验的工程师、设计师与业务专家，岗位覆盖核心系统、移动端与数据。",
                false,
                "暂未开启，敬请期待",
                List.of("后端工程", "前端体验", "数据与风控")
        ));
        return ApiResponse.ok(new RecruitmentView("加入我们", "与我们一起，把私人金库做到极致。", modules));
    }

    public record RecruitmentView(String title, String subtitle, Map<String, Module> modules) {
    }

    public record Module(String name, String description, boolean open, String notice, List<String> tracks) {
    }
}
