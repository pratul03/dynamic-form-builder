package com.vahn.formbuilder.config;

import com.vahn.formbuilder.dto.FormDtos.*;
import com.vahn.formbuilder.entity.Role;
import com.vahn.formbuilder.entity.User;
import com.vahn.formbuilder.repository.FormRepository;
import com.vahn.formbuilder.repository.UserRepository;
import com.vahn.formbuilder.service.FormService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final FormRepository formRepository;
    private final FormService formService;
    private final PasswordEncoder passwordEncoder;
    private final boolean seedEnabled;

    public DataSeeder(
            UserRepository userRepository,
            FormRepository formRepository,
            FormService formService,
            PasswordEncoder passwordEncoder,
            @Value("${app.seed.enabled:true}") boolean seedEnabled) {
        this.userRepository = userRepository;
        this.formRepository = formRepository;
        this.formService = formService;
        this.passwordEncoder = passwordEncoder;
        this.seedEnabled = seedEnabled;
    }

    @Override
    public void run(String... args) {
        if (!seedEnabled) return;

        seedUser("admin", "admin123", Role.ADMIN);
        seedUser("user", "user123", Role.USER);

        if (formRepository.count() == 0) {
            seedSampleActiveForm();
        }
    }

    private void seedUser(String username, String rawPassword, Role role) {
        if (userRepository.findByUsername(username).isEmpty()) {
            User user = new User();
            user.setUsername(username);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setRole(role);
            userRepository.save(user);
        }
    }

    private void seedSampleActiveForm() {
        FormRequest sample = new FormRequest(
                "Health & Lifestyle Assessment",
                "स्वास्थ्य एवं जीवनशैली मूल्यांकन",
                "Please complete your health profile. BMI is calculated automatically.",
                "कृपया अपना स्वास्थ्य विवरण भरें। बीएमआई स्वचालित रूप से गणना की जाएगी।",
                List.of(
                        new SectionRequest(
                                "Personal Details",
                                "व्यक्तिगत विवरण",
                                "Basic information about you",
                                "आपके बारे में बुनियादी जानकारी",
                                0,
                                true,
                                List.of(
                                        new QuestionRequest("fullName", "Full Name", "पूरा नाम", "Enter your full name", "अपना पूरा नाम दर्ज करें", null, "TEXT", null, true, true, true, "MANUAL", null, 0, List.of()),
                                        new QuestionRequest("assessmentDate", "Assessment Date", "मूल्यांकन तिथि", null, null, null, "DATE", null, true, true, true, "MANUAL", null, 1, List.of()),
                                        new QuestionRequest("programCode", "Program Code", "प्रोग्राम कोड", null, null, "VAHN-2026", "TEXT", null, false, false, true, "MANUAL", null, 2, List.of()),
                                        new QuestionRequest("gender", "Gender", "लिंग", null, null, null, "RADIO", null, true, true, true, "MANUAL", null, 3, List.of(
                                                new OptionRequest("male", "Male", "पुरुष", 0, true),
                                                new OptionRequest("female", "Female", "महिला", 1, true),
                                                new OptionRequest("other", "Other", "अन्य", 2, true)
                                        ))
                                )
                        ),
                        new SectionRequest(
                                "Body Metrics & Preferences",
                                "शारीरिक माप एवं प्राथमिकताएँ",
                                "Measurements and lifestyle choices",
                                "माप और जीवनशैली विकल्प",
                                1,
                                true,
                                List.of(
                                        new QuestionRequest("weightKg", "Weight", "वज़न", "e.g. 70", "उदा. 70", null, "NUMBER", "KG", true, true, true, "MANUAL", null, 0, List.of()),
                                        new QuestionRequest("heightCm", "Height", "ऊँचाई", "e.g. 175", "उदा. 175", null, "NUMBER", "cm", true, true, true, "MANUAL", null, 1, List.of()),
                                        new QuestionRequest("bmi", "Body Mass Index (BMI)", "बॉडी मास इंडेक्स (BMI)", null, null, null, "NUMBER", "kg/m2", false, false, true, "AUTO", "weightKg / ((heightCm / 100) * (heightCm / 100))", 2, List.of()),
                                        new QuestionRequest("activityLevel", "Activity Level", "गतिविधि स्तर", null, null, null, "DROPDOWN", null, true, true, true, "MANUAL", null, 3, List.of(
                                                new OptionRequest("sedentary", "Sedentary", "निष्क्रिय", 0, true),
                                                new OptionRequest("moderate", "Moderate", "मध्यम", 1, true),
                                                new OptionRequest("active", "Highly Active", "अत्यधिक सक्रिय", 2, true)
                                        )),
                                        new QuestionRequest("healthGoals", "Health Goals", "स्वास्थ्य लक्ष्य", null, null, null, "CHECKBOX", null, false, true, true, "MANUAL", null, 4, List.of(
                                                new OptionRequest("fitness", "General Fitness", "सामान्य फिटनेस", 0, true),
                                                new OptionRequest("weightLoss", "Weight Management", "वज़न प्रबंधन", 1, true),
                                                new OptionRequest("nutrition", "Better Nutrition", "बेहतर पोषण", 2, true)
                                        ))
                                )
                        )
                )
        );
        formService.createAndPublish(sample, "admin");
    }
}
