package com.vahn.formbuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.vahn.formbuilder.security.InputSanitizer;
import com.vahn.formbuilder.security.RateLimitFilter;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityHardeningTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private InputSanitizer inputSanitizer;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void inputSanitizer_stripsXssPayloads_preservesPlainText() {
        String dirty = "<script>alert('xss')</script><img src=x onerror=alert(1)>Hello <b>World</b> javascript:void(0)";
        String cleaned = inputSanitizer.sanitize(dirty);

        assertThat(cleaned).doesNotContain("<script>", "</script>", "<img", "onerror=", "javascript:", "<b>");
        assertThat(cleaned).contains("Hello World");
    }

    @Test
    void rateLimitFilter_blocksRequestsExceedingLimit() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, 2, 10, 10, objectMapper);
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 2; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/login");
            req.setRemoteAddr("10.0.0.42");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/auth/login");
        blockedReq.setRemoteAddr("10.0.0.42");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, chain);

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("Retry-After")).isEqualTo("60");
        verify(chain, times(2)).doFilter(any(), any());
    }

    @Test
    void securityHeaders_arePresentOnApiResponses() throws Exception {
        mockMvc.perform(get("/api/forms/active"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().exists("Content-Security-Policy"))
                .andExpect(header().exists("X-RateLimit-Limit"));
    }

    @Test
    void cors_blocksUntrustedVercelOrigins_allowsConfiguredOrigin() throws Exception {
        mockMvc.perform(get("/api/forms/active")
                        .header("Origin", "https://evil-demo.vercel.app"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/forms/active")
                        .header("Origin", "https://frontend-yd41.vercel.app"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://frontend-yd41.vercel.app"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }

    @Test
    void errorHandling_returnsClean400And405InsteadOf500() throws Exception {
        mockMvc.perform(get("/api/forms/public/not-a-uuid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid value for parameter 'id'"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Malformed JSON request body"));

        mockMvc.perform(delete("/api/auth/login"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
    }
}
