package com.dfield.util;

import javafx.scene.Parent;
import javafx.scene.Scene;
import javafx.scene.control.Dialog;
import javafx.scene.control.DialogPane;
import java.util.ArrayList;
import java.util.List;

public final class UiScale {
    public static final double BASE_FONT_PX = 18.0;
    public static final double MIN_SCALE = 0.80;
    public static final double MAX_SCALE = 1.25;
    public static final double STEP = 0.05;

    private static double scale = 1.0;
    private static final List<Runnable> listeners = new ArrayList<>();

    private UiScale() {}

    public static double getScale() {
        return scale;
    }

    public static int getPercent() {
        return (int) Math.round(scale * 100.0);
    }

    public static double getFontPx() {
        return Math.round(BASE_FONT_PX * scale * 10.0) / 10.0;
    }

    public static void decrease() {
        setScale(scale - STEP);
    }

    public static void reset() {
        setScale(1.0);
    }

    public static void increase() {
        setScale(scale + STEP);
    }

    public static void setScale(double newScale) {
        double clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round(newScale * 100.0) / 100.0));
        if (Math.abs(clamped - scale) < 1e-6) {
            return;
        }
        scale = clamped;
        for (Runnable r : List.copyOf(listeners)) {
            r.run();
        }
    }

    public static void addListener(Runnable listener) {
        if (listener != null && !listeners.contains(listener)) {
            listeners.add(listener);
        }
    }

    public static void applyTo(Parent root) {
        if (root == null) return;
        String current = root.getStyle() == null ? "" : root.getStyle();
        String cleaned = current.replaceAll("-fx-font-size:\s*[0-9.]+px;?", "").trim();
        String fontRule = "-fx-font-size: " + getFontPx() + "px;";
        root.setStyle(cleaned.isEmpty() ? fontRule : cleaned + " " + fontRule);
    }

    public static void applyTo(Scene scene) {
        if (scene != null && scene.getRoot() != null) {
            applyTo(scene.getRoot());
        }
    }

    public static void applyTo(Dialog<?> dialog) {
        if (dialog != null) {
            applyTo(dialog.getDialogPane());
        }
    }

    public static void applyTo(DialogPane pane) {
        if (pane != null) {
            applyTo((Parent) pane);
        }
    }
}
