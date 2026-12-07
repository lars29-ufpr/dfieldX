package com.dfield.util;

import java.text.MessageFormat;
import java.util.Locale;
import java.util.ResourceBundle;

public class I18n {
    private static ResourceBundle bundle;
    private static Locale currentLocale;

    static {
        String propLang = System.getProperty("user.language");
        Locale sys = Locale.getDefault();
        String lang = (propLang != null && !propLang.isBlank()) ? propLang.toLowerCase() : sys.getLanguage().toLowerCase();
         
        // Mapeamento dinâmico de idiomas suportados
        if (lang.equals("pt")) {
            setLocale(new Locale("pt", "BR"));
        } else if (lang.equals("es")) {
            setLocale(new Locale("es", "ES"));
        } else if (lang.equals("fr")) {
            setLocale(new Locale("fr", "FR"));
        } else if (lang.equals("ru")) {
            setLocale(new Locale("ru", "RU"));
        } else if (lang.equals("bg")) {
            setLocale(new Locale("bg", "BG")); // Búlgaro
} else if (lang.equals("uk")) {
            setLocale(new Locale("uk", "UA")); // Ucraniano
        } else if (lang.equals("de")) {
            setLocale(new Locale("de", "DE")); // Alemão
        } else if (lang.equals("it")) {
            setLocale(new Locale("it", "IT")); // Italiano
        } else if (lang.equals("zh")) {
            setLocale(Locale.SIMPLIFIED_CHINESE); // Chinês simplificado
        } else if (lang.equals("ja")) {
            setLocale(Locale.JAPANESE); // Japonês
        } else {
            setLocale(Locale.ENGLISH); // Fallback padrão
        }
    }

    public static void setLocale(Locale locale) {
        currentLocale = locale;
        Locale.setDefault(locale);
        bundle = ResourceBundle.getBundle("i18n.messages", currentLocale);
    }

    public static String get(String key) {
        try {
            return bundle.getString(key);
        } catch (Exception e) {
            return "!" + key + "!";
        }
    }

    public static String format(String key, Object... args) {
        try {
            String pattern = bundle.getString(key);
            if (pattern.contains("%")) {
                return String.format(currentLocale, pattern, args);
            }
            return MessageFormat.format(pattern, args);
        } catch (Exception e) {
            return "!" + key + "!";
        }
    }

    public static Locale getCurrentLocale() {
        return currentLocale;
    }
}
