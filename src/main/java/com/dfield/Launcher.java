package com.dfield;

import com.dfield.util.I18n;
import java.util.Locale;

public class Launcher {
    public static void main(String[] args) {
        if (args != null) {
            for (String arg : args) {
                if (arg == null) continue;
                String lower = arg.toLowerCase();
                if (lower.startsWith("--lang=")) {
                    String tag = arg.substring(7).replace('_', '-');
                    Locale parsed = Locale.forLanguageTag(tag);
                    if (!parsed.getLanguage().isEmpty()) {
                        I18n.setLocale(parsed);
                    }
                    break;
                } else if (lower.equals("-zh")) {
                    I18n.setLocale(Locale.SIMPLIFIED_CHINESE);
                    break;
                } else if (lower.equals("-ja")) {
                    I18n.setLocale(Locale.JAPANESE);
                    break;
                } else if (lower.equals("-pt")) {
                    I18n.setLocale(new Locale("pt", "BR"));
                    break;
                } else if (lower.equals("-en")) {
                    I18n.setLocale(Locale.ENGLISH);
                    break;
                }
            }
        }
        MainApp.main(args);
    }
}
