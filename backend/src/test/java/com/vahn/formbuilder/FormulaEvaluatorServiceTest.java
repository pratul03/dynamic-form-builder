package com.vahn.formbuilder;

import com.vahn.formbuilder.dto.FormDtos.QuestionRequest;
import com.vahn.formbuilder.exception.ValidationException;
import com.vahn.formbuilder.service.FormulaEvaluatorService;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FormulaEvaluatorServiceTest {

    private final FormulaEvaluatorService service = new FormulaEvaluatorService();

    private QuestionRequest manualQuestion(String key) {
        return new QuestionRequest(key, key, null, null, null, null, "NUMBER", null, false, true, true, "MANUAL", null, 0, List.of());
    }

    private QuestionRequest autoQuestion(String key, String expr) {
        return new QuestionRequest(key, key, null, null, null, null, "NUMBER", null, false, false, true, "AUTO", expr, 1, List.of());
    }

    @Test
    void extractVariables_ignoresBuiltinFunctionsAndConstants() {
        Set<String> vars = service.extractVariables("ceil(sqrt(weightKg) + pi) * pow(bonus, 2)");
        assertThat(vars).containsExactly("weightKg", "bonus");
    }

    @Test
    void validateFormFormulas_allowsBuiltinFunctions() {
        Map<String, String> errors = new LinkedHashMap<>();
        service.validateFormFormulas(List.of(
                manualQuestion("weightKg"),
                autoQuestion("rootWeight", "sqrt(weightKg)")
        ), errors);

        assertThat(errors).isEmpty();
    }

    @Test
    void validateFormFormulas_rejectsSelfReferenceAndUnknownKeysAndCycles() {
        Map<String, String> selfRefErrors = new LinkedHashMap<>();
        service.validateFormFormulas(List.of(autoQuestion("a", "a + 1")), selfRefErrors);
        assertThat(selfRefErrors).containsKey("question.a.calculationExpression");

        Map<String, String> unknownErrors = new LinkedHashMap<>();
        service.validateFormFormulas(List.of(autoQuestion("b", "missingKey * 2")), unknownErrors);
        assertThat(unknownErrors).containsKey("question.b.calculationExpression");

        Map<String, String> cycleErrors = new LinkedHashMap<>();
        service.validateFormFormulas(List.of(
                autoQuestion("x", "y + 1"),
                autoQuestion("y", "x + 1")
        ), cycleErrors);
        assertThat(cycleErrors.values()).anyMatch(msg -> msg.contains("Circular dependency"));
    }

    @Test
    void evaluate_computesArithmeticAndFunctions_andRejectsDivisionByZero() {
        double result = service.evaluate("rootProfit", "ceil(sqrt(sellingPrice - purchasePrice))",
                Map.of("sellingPrice", 125.0, "purchasePrice", 25.0));
        assertThat(result).isEqualTo(10.0);

        assertThatThrownBy(() -> service.evaluate("ratio", "sellingPrice / zeroVal",
                Map.of("sellingPrice", 100.0, "zeroVal", 0.0)))
                .isInstanceOf(ValidationException.class);
    }
}
