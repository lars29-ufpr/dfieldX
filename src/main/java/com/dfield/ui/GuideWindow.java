package com.dfield.ui;

import com.dfield.util.I18n;

import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.image.Image;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.web.WebView;
import javafx.stage.Modality;
import javafx.stage.Stage;

import java.net.URL;

public class GuideWindow {

    public static void show(Stage ownerStage) {
        Stage stage = new Stage();
        stage.initOwner(null);
        stage.initModality(Modality.NONE);
        stage.setOnShown(ev -> { stage.toFront(); stage.requestFocus(); });
        stage.setTitle(I18n.get("guide.title"));

        try {
            var iconStream = GuideWindow.class.getResourceAsStream("/icons/dfieldX_icon.png");
            if (iconStream != null) {
                stage.getIcons().add(new Image(iconStream));
            }
        } catch (Exception ignored) {}

        WebView webView = new WebView();
        final double[] fontScale = {1.0};
        webView.setFontScale(fontScale[0]);

        String lang = I18n.getCurrentLocale().getLanguage();
        String guidePath = "/guide/tutorial_en.html";

        if (lang.equalsIgnoreCase("pt")) {
            guidePath = "/guide/tutorial.html";
        } else if (lang.equalsIgnoreCase("es")) {
            guidePath = "/guide/tutorial_es.html";
        } else if (lang.equalsIgnoreCase("fr")) {
            guidePath = "/guide/tutorial_fr.html";
        } else if (lang.equalsIgnoreCase("ru")) {
            guidePath = "/guide/tutorial_ru.html";
        } else if (lang.equalsIgnoreCase("bg")) {
            guidePath = "/guide/tutorial_bg.html";
        } else if (lang.equalsIgnoreCase("uk")) {
            guidePath = "/guide/tutorial_uk.html";
        } else if (lang.equalsIgnoreCase("de")) {
            guidePath = "/guide/tutorial_de.html";
        } else if (lang.equalsIgnoreCase("it")) {
            guidePath = "/guide/tutorial_it.html";
        } else if (lang.equalsIgnoreCase("zh")) {
            guidePath = "/guide/tutorial_zh.html";
        } else if (lang.equalsIgnoreCase("ja")) {
            guidePath = "/guide/tutorial_ja.html";
        }

        URL guideUrl = GuideWindow.class.getResource(guidePath);
        if (guideUrl == null) {
            guideUrl = GuideWindow.class.getResource("/guide/tutorial_en.html");
        }
        if (guideUrl == null) {
            guideUrl = GuideWindow.class.getResource("/guide/tutorial.html");
        }
        if (guideUrl != null) {
            webView.getEngine().load(guideUrl.toExternalForm());
        }

        Label lblScale = new Label("100%");
        lblScale.setStyle("-fx-text-fill: #94a3b8; -fx-font-weight: bold;");

        Button btnSmaller = new Button("A-");
        Button btnReset = new Button("A");
        Button btnLarger = new Button("A+");

        String btnStyle = "-fx-background-color: #1e293b; -fx-text-fill: #e2e8f0; -fx-border-color: #334155; -fx-font-weight: bold; -fx-cursor: hand;";
        btnSmaller.setStyle(btnStyle);
        btnReset.setStyle(btnStyle);
        btnLarger.setStyle(btnStyle);

        Runnable applyScale = () -> {
            webView.setFontScale(fontScale[0]);
            lblScale.setText(Math.round(fontScale[0] * 100) + "%");
        };

        btnSmaller.setOnAction(e -> {
            fontScale[0] = Math.max(0.7, Math.round((fontScale[0] - 0.1) * 10.0) / 10.0);
            applyScale.run();
        });

        btnReset.setOnAction(e -> {
            fontScale[0] = 1.0;
            applyScale.run();
        });

        btnLarger.setOnAction(e -> {
            fontScale[0] = Math.min(2.0, Math.round((fontScale[0] + 0.1) * 10.0) / 10.0);
            applyScale.run();
        });

        HBox topBar = new HBox(8, new Label(""), btnSmaller, btnReset, btnLarger, lblScale);
        topBar.setAlignment(Pos.CENTER_RIGHT);
        topBar.setPadding(new Insets(8, 12, 8, 12));
        topBar.setStyle("-fx-background-color: #161b22; -fx-border-color: #30363d; -fx-border-width: 0 0 1 0;");

        BorderPane root = new BorderPane(webView);
        root.setTop(topBar);
        root.setStyle("-fx-background-color: #0f131a;");

        Scene scene = new Scene(root, 960, 750);
        stage.setScene(scene);
        stage.setMinWidth(700);
        stage.setMinHeight(500);
        stage.show();
    }
}
