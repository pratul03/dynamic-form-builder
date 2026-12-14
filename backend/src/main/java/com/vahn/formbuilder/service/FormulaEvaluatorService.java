package com.vahn.formbuilder.service;

import com.vahn.formbuilder.dto.FormDtos.QuestionRequest;
import com.vahn.formbuilder.entity.CalculationMode;
import com.vahn.formbuilder.entity.Question;
import com.vahn.formbuilder.exception.ValidationException;
import net.objecthunter.exp4j.Expression;
import net.objecthunter.exp4j.ExpressionBuilder;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class FormulaEvaluatorService {

    private static final Pattern IDENTIFIER_PATTERN = Pattern.compile("\\b([a-zA-Z][a-zA-Z0-9]*)\\b");
    private static final Set<String> BUILTIN_IDENTIFIERS = Set.of(
            "abs", "acos", "asin", "atan", "cbrt", "ceil", "cos", "cosh",
            "exp", "expm1", "floor", "log", "log10", "log2", "log1p",
            "pow", "signum", "sin", "sinh",
            "sqrt", "tan", "tanh", "pi", "e", "phi"
    );

    public Set<String> extractVariables(String expression) {
        Set<String> vars = new LinkedHashSet<>();
        Matcher matcher = IDENTIFIER_PATTERN.matcher(expression);
        while (matcher.find()) {
            String token = matcher.group(1);
            if (!BUILTIN_IDENTIFIERS.contains(token)) {
                vars.add(token);
            }
        }
        return vars;
    }

    public void validateFormFormulas(List<QuestionRequest> allQuestions, Map<String, String> fieldErrors) {
        Map<String, QuestionRequest> byKey = new LinkedHashMap<>();
        for (QuestionRequest q : allQuestions) {
            if (q.accessKey() != null) {
                byKey.put(q.accessKey(), q);
            }
        }

        Map<String, Set<String>> adj = new LinkedHashMap<>();

        for (QuestionRequest q : allQuestions) {
            boolean isAuto = "AUTO".equalsIgnoreCase(q.calculationMode());
            if (!isAuto) continue;

            String key = q.accessKey();
            String expr = q.calculationExpression();
            if (expr == null || expr.isBlank()) {
                fieldErrors.put("question." + key + ".calculationExpression",
                        "Calculation expression is required when calculationMode is AUTO");
                continue;
            }

            Set<String> vars = extractVariables(expr);
            if (vars.isEmpty()) {
                fieldErrors.put("question." + key + ".calculationExpression",
                        "AUTO formula must reference at least one question accessKey");
                continue;
            }

            for (String var : vars) {
                if (var.equals(key)) {
                    fieldErrors.put("question." + key + ".calculationExpression",
                            "Question cannot reference itself in calculationExpression");
                } else if (!byKey.containsKey(var)) {
                    fieldErrors.put("question." + key + ".calculationExpression",
                            "Referenced accessKey '" + var + "' does not exist in this form");
                }
            }

            try {
                new ExpressionBuilder(expr).variables(vars).build();
            } catch (Exception ex) {
                fieldErrors.put("question." + key + ".calculationExpression",
                        "Invalid formula syntax: " + ex.getMessage());
            }

            adj.put(key, vars);
        }

        if (!fieldErrors.isEmpty()) return;

        // Cycle detection via 3-color DFS
        Map<String, Integer> state = new HashMap<>(); // 0=unvisited, 1=visiting, 2=visited
        for (String node : adj.keySet()) {
            if (hasCycle(node, adj, state)) {
                fieldErrors.put("question." + node + ".calculationExpression",
                        "Circular dependency detected in AUTO calculation formulas");
                break;
            }
        }
    }

    private boolean hasCycle(String node, Map<String, Set<String>> adj, Map<String, Integer> state) {
        int s = state.getOrDefault(node, 0);
        if (s == 1) return true;
        if (s == 2) return false;
        state.put(node, 1);
        for (String dep : adj.getOrDefault(node, Set.of())) {
            if (adj.containsKey(dep) && hasCycle(dep, adj, state)) {
                return true;
            }
        }
        state.put(node, 2);
        return false;
    }

    public List<Question> topologicalSortAutoQuestions(List<Question> activeQuestions) {
        Map<String, Question> autoByKey = new LinkedHashMap<>();
        for (Question q : activeQuestions) {
            if (q.getCalculationMode() == CalculationMode.AUTO) {
                autoByKey.put(q.getAccessKey(), q);
            }
        }

        List<Question> ordered = new ArrayList<>();
        Set<String> visited = new HashSet<>();
        for (String key : autoByKey.keySet()) {
            visit(key, autoByKey, visited, ordered);
        }
        return ordered;
    }

    private void visit(String key, Map<String, Question> autoByKey, Set<String> visited, List<Question> ordered) {
        if (visited.contains(key)) return;
        visited.add(key);
        Question q = autoByKey.get(key);
        if (q != null && q.getCalculationExpression() != null) {
            for (String dep : extractVariables(q.getCalculationExpression())) {
                if (autoByKey.containsKey(dep)) {
                    visit(dep, autoByKey, visited, ordered);
                }
            }
            ordered.add(q);
        }
    }

    public double evaluate(String accessKey, String expressionText, Map<String, Double> numericValues) {
        Set<String> vars = extractVariables(expressionText);
        ExpressionBuilder builder = new ExpressionBuilder(expressionText).variables(vars);
        Expression expression = builder.build();
        for (String var : vars) {
            expression.setVariable(var, numericValues.getOrDefault(var, 0.0));
        }
        try {
            double result = expression.evaluate();
            if (Double.isNaN(result) || Double.isInfinite(result)) {
                throw new ValidationException("Auto-calculation resulted in an invalid number (e.g. division by zero)",
                        Map.of(accessKey, "Invalid calculation result (division by zero or undefined)"));
            }
            return Math.round(result * 100.0) / 100.0;
        } catch (ArithmeticException ex) {
            throw new ValidationException("Auto-calculation arithmetic error",
                    Map.of(accessKey, "Arithmetic error: " + ex.getMessage()));
        }
    }
}
