package com.vahn.formbuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vahn.formbuilder.dto.AuthDtos.LoginRequest;
import com.vahn.formbuilder.dto.FormDtos.*;
import com.vahn.formbuilder.dto.SubmissionDtos.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DynamicFormBuilderIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String adminToken;
    private String userToken;

    @BeforeEach
    void setUp() throws Exception {
        adminToken = login("admin", "admin123");
        userToken = login("user", "user123");
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(username, password))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    @Test
    void rbac_userCannotModifyForms_adminCan() throws Exception {
        FormRequest req = simpleForm("RBAC Test Form");

        mockMvc.perform(post("/api/forms")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/forms/active?includeInactive=true")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/forms")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isActive").value(true));
    }

    @Test
    void formValidation_rejectsInvalidAccessKey_imageType_missingOptions_andCircularAuto() throws Exception {
        // 1. Non-alphanumeric accessKey & IMAGE field type
        FormRequest badKeyAndImage = new FormRequest(
                "Invalid Form", null, null, null,
                List.of(new SectionRequest("Sec", null, null, null, 0, true, List.of(
                        new QuestionRequest("bad_key!", "Bad Key", null, null, null, null, "TEXT", null, true, true, true, "MANUAL", null, 0, List.of()),
                        new QuestionRequest("pic1", "Photo", null, null, null, null, "IMAGE", null, false, true, true, "MANUAL", null, 1, List.of()),
                        new QuestionRequest("drop1", "Drop", null, null, null, null, "DROPDOWN", null, false, true, true, "MANUAL", null, 2, List.of())
                )))
        );

        mockMvc.perform(post("/api/forms")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badKeyAndImage)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors['sections[0].questions[0].accessKey']").exists())
                .andExpect(jsonPath("$.fieldErrors['sections[0].questions[1].fieldType']").exists())
                .andExpect(jsonPath("$.fieldErrors['sections[0].questions[2].options']").exists());

        // 2. Circular AUTO formula
        FormRequest circularAuto = new FormRequest(
                "Circular Form", null, null, null,
                List.of(new SectionRequest("Sec", null, null, null, 0, true, List.of(
                        new QuestionRequest("a1", "A1", null, null, null, null, "NUMBER", null, false, false, true, "AUTO", "b1 + 1", 0, List.of()),
                        new QuestionRequest("b1", "B1", null, null, null, null, "NUMBER", null, false, false, true, "AUTO", "a1 + 1", 1, List.of())
                )))
        );

        mockMvc.perform(post("/api/forms")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(circularAuto)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Form validation failed"));
    }

    @Test
    void submissionValidation_andAutoCalculation_andHistoricalIntegrity() throws Exception {
        // 1. Admin creates v1 form with required, inactive-required, non-editable default, bilingual dropdown, and AUTO fields
        FormRequest v1Req = new FormRequest(
                "Employee Salary v1", null, "v1 desc", null,
                List.of(new SectionRequest("Compensation", null, null, null, 0, true, List.of(
                        new QuestionRequest("base", "Base Salary", null, null, null, null, "NUMBER", "USD", true, true, true, "MANUAL", null, 0, List.of()),
                        new QuestionRequest("bonus", "Bonus", null, null, null, null, "NUMBER", "USD", false, true, true, "MANUAL", null, 1, List.of()),
                        new QuestionRequest("total", "Total", null, null, null, null, "NUMBER", "USD", false, false, true, "AUTO", "base + bonus", 2, List.of()),
                        new QuestionRequest("tax", "Tax (10%)", null, null, null, null, "NUMBER", "USD", false, false, true, "AUTO", "total * 0.1", 3, List.of()),
                        new QuestionRequest("dept", "Department", null, null, null, null, "DROPDOWN", null, true, true, true, "MANUAL", null, 4, List.of(
                                new OptionRequest("eng", "Engineering", "इंजीनियरिंग", 0, true),
                                new OptionRequest("hr", "HR", "मानव संसाधन", 1, true)
                        )),
                        new QuestionRequest("code", "Batch Code", null, null, null, "BATCH-1", "TEXT", null, false, false, true, "MANUAL", null, 5, List.of()),
                        new QuestionRequest("hiddenReq", "Inactive Required", null, null, null, null, "TEXT", null, true, true, false, "MANUAL", null, 6, List.of())
                )))
        );

        MvcResult v1Res = mockMvc.perform(post("/api/forms")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(v1Req)))
                .andExpect(status().isCreated())
                .andReturn();
        FormResponse v1Form = objectMapper.readValue(v1Res.getResponse().getContentAsString(), FormResponse.class);
        UUID v1Id = v1Form.id();

        // 2. User fails submission with missing required field & invalid dropdown option
        SubmissionRequest badSub = new SubmissionRequest(List.of(
                new AnswerInput("dept", objectMapper.getNodeFactory().textNode("invalidOption"))
        ));
        mockMvc.perform(post("/api/submissions")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badSub)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.base").exists())
                .andExpect(jsonPath("$.fieldErrors.dept").exists());

        // 3. User submits valid answers (trying to tamper with 'code' and 'total' — backend must enforce default & AUTO)
        SubmissionRequest goodSub = new SubmissionRequest(List.of(
                new AnswerInput("base", objectMapper.getNodeFactory().numberNode(1000)),
                new AnswerInput("bonus", objectMapper.getNodeFactory().numberNode(200)),
                new AnswerInput("dept", objectMapper.getNodeFactory().textNode("eng")),
                new AnswerInput("code", objectMapper.getNodeFactory().textNode("HACKED")),
                new AnswerInput("total", objectMapper.getNodeFactory().numberNode(999999))
        ));
        MvcResult subRes = mockMvc.perform(post("/api/submissions")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(goodSub)))
                .andExpect(status().isCreated())
                .andReturn();
        SubmissionResponse savedSub = objectMapper.readValue(subRes.getResponse().getContentAsString(), SubmissionResponse.class);

        // Verify chained AUTO calculation and non-editable defaultValue
        var answerMap = savedSub.answers().stream()
                .collect(java.util.stream.Collectors.toMap(SubmissionAnswerResponse::accessKey, SubmissionAnswerResponse::value));
        assertThat(answerMap.get("total").asDouble()).isEqualTo(1200.0);
        assertThat(answerMap.get("tax").asDouble()).isEqualTo(120.0);
        assertThat(answerMap.get("code").asText()).isEqualTo("BATCH-1");

        // 4. Admin updates form to v2 (completely different structure)
        FormRequest v2Req = simpleForm("Employee Feedback v2");
        mockMvc.perform(put("/api/forms/" + v1Id)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(v2Req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Employee Feedback v2"))
                .andExpect(jsonPath("$.isActive").value(true));

        // Active form is now v2
        mockMvc.perform(get("/api/forms/active"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Employee Feedback v2"));

        // Submitting directly to inactive v1 formId must be rejected
        mockMvc.perform(post("/api/submissions/" + v1Id)
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(goodSub)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Cannot submit answers to an inactive form. Please submit against the active form."));

        // 5. Historical submission still returns v1 structure and answers intact
        mockMvc.perform(get("/api/submissions/" + savedSub.id())
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.formId").value(v1Id.toString()))
                .andExpect(jsonPath("$.form.title").value("Employee Salary v1"))
                .andExpect(jsonPath("$.answers.length()").value(6));
    }

    private FormRequest simpleForm(String title) {
        return new FormRequest(
                title, null, null, null,
                List.of(new SectionRequest("General", null, null, null, 0, true, List.of(
                        new QuestionRequest("q1", "Question 1", null, null, null, null, "TEXT", null, true, true, true, "MANUAL", null, 0, List.of())
                )))
        );
    }
}
