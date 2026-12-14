package com.vahn.formbuilder.security;

import org.springframework.stereotype.Component;

import java.util.regex.Pattern;

@Component
public class InputSanitizer {

    private static final Pattern SCRIPT_TAG = Pattern.compile("(?is)<script.*?>.*?</script>");
    private static final Pattern STYLE_TAG = Pattern.compile("(?is)<style.*?>.*?</style>");
    private static final Pattern HTML_TAG = Pattern.compile("<[^>]+>");
    private static final Pattern JAVASCRIPT_URI = Pattern.compile("(?i)javascript\\s*:");
    private static final Pattern EVENT_HANDLER = Pattern.compile("(?i)\\bon\\w+\\s*=");

    public String sanitize(String input) {
        if (input == null) return null;
        String cleaned = SCRIPT_TAG.matcher(input).replaceAll("");
        cleaned = STYLE_TAG.matcher(cleaned).replaceAll("");
        cleaned = JAVASCRIPT_URI.matcher(cleaned).replaceAll("");
        cleaned = EVENT_HANDLER.matcher(cleaned).replaceAll("");
        cleaned = HTML_TAG.matcher(cleaned).replaceAll("");
        return cleaned.trim();
    }
}
