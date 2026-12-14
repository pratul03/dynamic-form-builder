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
            seedVahn360IntakeForm();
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

    private void seedVahn360IntakeForm() {
        FormRequest vahn360 = new FormRequest(
                "Vahn360 Dealership & Vehicle Intake Form",
                "Vahn360 ডিলারশিপ এবং গাড়ির ইনটেক ফর্ম",
                "Onboard a used-car dealership onto Vahn360 Dealer OS and calculate per-vehicle profit & margin automatically.",
                "Vahn360 ডিলার OS-এ একটি ব্যবহৃত-গাড়ির ডিলারশিপকে অন্তর্ভুক্ত করুন এবং স্বয়ংক্রিয়ভাবে প্রতি-গাড়ির মুনাফা ও মার্জিন গণনা করুন।",
                List.of(
                        new SectionRequest(
                                "Dealership Profile",
                                "ডিলারশিপের প্রোফাইল",
                                "Basic details about the used car dealership and current workflow.",
                                "ব্যবহৃত গাড়ির ডিলারশিপ এবং বর্তমান ওয়ার্কফ্লো সম্পর্কে মৌলিক বিবরণ।",
                                0,
                                true,
                                List.of(
                                        new QuestionRequest("dealerName", "Dealership Name", "ডিলারশিপের নাম", "e.g. Apex Auto Hub", "যেমন, Apex Auto Hub", null, "TEXT", null, true, true, true, "MANUAL", null, 0, List.of()),
                                        new QuestionRequest("onboardingDate", "Onboarding Date", "জয়েন করার তারিখ", null, null, null, "DATE", null, true, true, true, "MANUAL", null, 1, List.of()),
                                        new QuestionRequest("dealerCity", "Primary Dealership City", "প্রাথমিক ডিলারশিপের শহর", null, null, null, "DROPDOWN", null, true, true, true, "MANUAL", null, 2, List.of(
                                                new OptionRequest("delhiNcr", "Delhi NCR", "দিল্লি এনসিআর", 0, true),
                                                new OptionRequest("mumbai", "Mumbai", "মুম্বই", 1, true),
                                                new OptionRequest("bengaluru", "Bengaluru", "বেঙ্গালুরু", 2, true),
                                                new OptionRequest("pune", "Pune", "পুনে", 3, true),
                                                new OptionRequest("jaipur", "Jaipur", "জয়পুর", 4, true),
                                                new OptionRequest("kolkata", "Kolkata", "কলকাতা", 5, true)
                                        )),
                                        new QuestionRequest("platformPlan", "Operating System Tier", "অপারেটিং সিস্টেম", null, null, "Vahn360 Dealer OS", "TEXT", null, false, false, true, "MANUAL", null, 3, List.of()),
                                        new QuestionRequest("inspectorName", "Inspector Name", null, null, null, null, "TEXT", null, false, true, true, "MANUAL", null, 4, List.of())
                                )
                        ),
                        new SectionRequest(
                                "Vehicle Intake & True P&L",
                                "গাড়ির ইনটেক এবং প্রকৃত লাভ-ক্ষতি",
                                "Enter vehicle pricing to auto-calculate net profit and margin.",
                                "নিট মুনাফা এবং মার্জিন অটো-ক্যালকুলেট করতে গাড়ির মূল্য লিখুন।",
                                1,
                                true,
                                List.of(
                                        new QuestionRequest("regNumber", "Vehicle Registration Number", "গাড়ির রেজিস্ট্রেশন নম্বর।", "e.g. MH12AB1234", "যেমন MH12AB1234", null, "TEXT", null, true, true, true, "MANUAL", null, 0, List.of()),
                                        new QuestionRequest("fuelType", "Fuel Type", "জ্বালানির ধরন", null, null, null, "RADIO", null, true, true, true, "MANUAL", null, 1, List.of(
                                                new OptionRequest("petrol", "Petrol", "পেট্রল", 0, true),
                                                new OptionRequest("diesel", "Diesel", "ডিজেল", 1, true),
                                                new OptionRequest("cng", "CNG", "CNG", 2, true),
                                                new OptionRequest("ev", "Electric (EV)", "বৈদ্যুতিক (EV)", 3, true)
                                        )),
                                        new QuestionRequest("purchasePrice", "Purchase Price", "ক্রয় মূল্য", "e.g. 500000", "যেমন ৫০০০০০", null, "NUMBER", "INR", true, true, true, "MANUAL", null, 2, List.of()),
                                        new QuestionRequest("refurbCost", "Refurbishment & Challan Cost", "মেরামত ও চালান খরচ", "e.g. 25000", "যেমন ২৫০০০", null, "NUMBER", "INR", false, true, true, "MANUAL", null, 3, List.of()),
                                        new QuestionRequest("sellingPrice", "Expected Selling Price", "প্রত্যাশিত বিক্রয় মূল্য", "e.g. 600000", "যেমন ৬০০০০০", null, "NUMBER", "INR", true, true, true, "MANUAL", null, 4, List.of()),
                                        new QuestionRequest("netProfit", "Estimated Net Profit", "আনুমানিক নিট মুনাফা", null, null, null, "NUMBER", "INR", false, false, true, "AUTO", "sellingPrice - (purchasePrice + refurbCost)", 5, List.of()),
                                        new QuestionRequest("profitMargin", "Estimated Profit Margin", "আনুমানিক লাভজনক মার্জিন", null, null, null, "NUMBER", "%", false, false, true, "AUTO", "(netProfit / sellingPrice) * 100", 6, List.of())
                                )
                        ),
                        new SectionRequest(
                                "Vahn360 Modules & Notes",
                                "Vahn360 মডিউল এবং নোট",
                                "Select the Vahn360 modules required for this dealership.",
                                "এই ডিলারশিপের জন্য প্রয়োজনীয় Vahn360 মডিউলগুলি বেছে নিন।",
                                2,
                                true,
                                List.of(
                                        new QuestionRequest("modules", "Vahn360 Modules Required", "Vahn360 মডিউলগুলি আবশ্যক", null, null, null, "CHECKBOX", null, true, true, true, "MANUAL", null, 0, List.of(
                                                new OptionRequest("inventoryAi", "Inventory & AI Photo Studio", "ইনভেন্টরি এবং AI ফটো স্টুডিও", 0, true),
                                                new OptionRequest("crmWhatsapp", "Omnichannel CRM & WhatsApp Leads", "ওমনিচ্যানেল CRM এবং WhatsApp লিড", 1, true),
                                                new OptionRequest("insurance", "Car Insurance & Renewal Automation", "গাড়ির বীমা ও রিনিউয়াল অটোমেশন", 2, true),
                                                new OptionRequest("finance", "Auto Loan & Finance Tracking", "অটো লোন ও আর্থিক লেনদেন ট্র্যাক করা", 3, true),
                                                new OptionRequest("challanHistory", "Challan & Service History Check", "চালান এবং পরিষেবার ইতিহাস পরীক্ষা", 4, true),
                                                new OptionRequest("b2cMarket", "B2C Marketplace Integration", "B2C মার্কেটপ্লেস ইন্টিগ্রেশন", 5, true)
                                        )),
                                        new QuestionRequest("dealerNotes", "Additional Requirements / Notes", "অতিরিক্ত আবশ্যকতা / নোট", "Any custom integration or migration notes...", "কোনও কাস্টম ইন্টিগ্রেশন বা মাইগ্রেশন সংক্রান্ত নোট...", null, "TEXTAREA", null, false, true, true, "MANUAL", null, 1, List.of())
                                )
                        )
                )
        );
        formService.createAndPublish(vahn360, "admin");
    }
}
