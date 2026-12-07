package com.dfield.ui;

import com.dfield.util.I18n;
import com.dfield.util.UiScale;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.Separator;
import javafx.scene.image.Image;
import javafx.scene.image.ImageView;
import javafx.scene.layout.HBox;
import java.io.InputStream;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.text.Font;
import javafx.scene.text.FontWeight;
import javafx.scene.text.TextAlignment;
import javafx.stage.Modality;
import javafx.stage.Stage;

public class AboutDialog {


    private static StackPane buildLogoBadge(String resourcePath, double targetHeight, double maxWidth, double scale) {
        InputStream is = AboutDialog.class.getResourceAsStream(resourcePath);
        if (is == null) return null;
        Image img = new Image(is);
        if (img.isError()) return null;

        ImageView iv = new ImageView(img);
        iv.setPreserveRatio(true);
        iv.setFitHeight(targetHeight);
        if (maxWidth > 0) {
            iv.setFitWidth(maxWidth);
        }
        iv.setSmooth(true);

        StackPane badge = new StackPane(iv);
        badge.setAlignment(Pos.CENTER);
        badge.setPadding(new Insets(6 * scale, 10 * scale, 6 * scale, 10 * scale));
        badge.setStyle(
            "-fx-background-color: rgba(240, 244, 248, 0.94); " +
            "-fx-background-radius: " + (8 * scale) + ";"
        );
        return badge;
    }

    public static void show(Stage owner) {
        Stage stage = new Stage();
        // Sem initOwner e sem modalidade bloqueante para evitar minimização no Wayland/KWin
        stage.initOwner(null);
        stage.initModality(Modality.NONE);
        stage.setOnShown(e -> { stage.toFront(); stage.requestFocus(); });
        try (InputStream iconStream = AboutDialog.class.getResourceAsStream("/icons/dfieldX_icon.png")) {
            if (iconStream != null) {
                Image appIcon = new Image(iconStream);
                if (!appIcon.isError()) {
                    stage.getIcons().add(appIcon);
                }
            }
        } catch (Exception ignored) {}
        stage.setTitle(I18n.get("about.title"));
        stage.setResizable(false);

        VBox root = new VBox(12);
        root.setAlignment(Pos.CENTER);
        root.setPadding(new Insets(24, 30, 24, 30));
        root.setStyle("-fx-background-color: #12161f;");

        double s = UiScale.getScale();

        // Título Principal + Logos laterais maiores e bem espaçadas no topo
        Label lblTitle = new Label("dfieldX");
        lblTitle.setFont(Font.font("System", FontWeight.BOLD, 36 * s));
        lblTitle.setTextFill(Color.WHITE);
        lblTitle.setPadding(new Insets(0, 28 * s, 0, 28 * s));

        StackPane ufprBadge = buildLogoBadge("/images/ufpr_clean.png", 82 * s, 210 * s, s);
        StackPane dmatBadge = buildLogoBadge("/images/dmat_clean.png", 86 * s, 115 * s, s);

        HBox headerBox = new HBox(18 * s);
        headerBox.setAlignment(Pos.CENTER);
        if (ufprBadge != null) headerBox.getChildren().add(ufprBadge);
        headerBox.getChildren().add(lblTitle);
        if (dmatBadge != null) headerBox.getChildren().add(dmatBadge);

        // Versão
        Label lblVersion = new Label(I18n.get("about.version"));
        lblVersion.setFont(Font.font("System", FontWeight.NORMAL, 18.5 * s));
        lblVersion.setTextFill(Color.web("#8395a7"));

        // Autor e Afiliação
        VBox authorBox = new VBox(4);
        authorBox.setAlignment(Pos.CENTER);

        Label lblDevBy = new Label(I18n.get("about.developed_by"));
        lblDevBy.setFont(Font.font("System", FontWeight.BOLD, 18.5 * s));
        lblDevBy.setTextFill(Color.web("#54a0ff"));

        Label lblAuthor = new Label("Luiz Antonio Ribeiro de Santana");
        lblAuthor.setFont(Font.font("System", FontWeight.BOLD, 19.5 * s));
        lblAuthor.setTextFill(Color.web("#54a0ff"));

        Label lblDept = new Label("Departamento de Matemática (DMAT) — UFPR");
        lblDept.setFont(Font.font("System", FontWeight.BOLD, 18.5 * s));
        lblDept.setTextFill(Color.web("#54a0ff"));

        authorBox.getChildren().addAll(lblDevBy, lblAuthor, lblDept);

        // Separador superior
        Separator sep1 = new Separator();
        sep1.setStyle("-fx-background-color: #2c3e50;");
        sep1.setPrefWidth(820 * s);

        // Subtítulo
        Label lblSubtitle = new Label(I18n.get("about.subtitle"));
        lblSubtitle.setFont(Font.font("System", FontWeight.NORMAL, 20 * s));
        lblSubtitle.setTextFill(Color.WHITE);
        lblSubtitle.setTextAlignment(TextAlignment.CENTER);

        // Lista de Características
        VBox featuresBox = new VBox(6);
        featuresBox.setAlignment(Pos.CENTER_LEFT);
        featuresBox.setPadding(new Insets(6, 10, 6, 10));
        featuresBox.setPrefWidth(820 * s);

        String bullet = "• ";
        String[] features = {
            I18n.get("about.feat1"),
            I18n.get("about.feat2"),
            I18n.get("about.feat3"),
            I18n.get("about.feat4"),
            I18n.get("about.feat5")
        };

        for (String feat : features) {
            Label lblFeat = new Label(bullet + feat);
            lblFeat.setFont(Font.font("System", FontWeight.NORMAL, 18 * s));
            lblFeat.setTextFill(Color.web("#c8d6e5"));
            lblFeat.setWrapText(true);
            lblFeat.setMaxWidth(780 * s);
            lblFeat.setPrefWidth(780 * s);
            featuresBox.getChildren().add(lblFeat);
        }


        // Separador inferior
        Separator sep2 = new Separator();
        sep2.setStyle("-fx-background-color: #2c3e50;");
        sep2.setPrefWidth(820 * s);

        // Botão Fechar
        Button btnClose = new Button(I18n.get("btn.close"));
        btnClose.setFont(Font.font("System", FontWeight.BOLD, 18.5 * s));
        btnClose.setTextFill(Color.WHITE);
        btnClose.setPrefWidth(170 * s);
        btnClose.setPrefHeight(48 * s);
        btnClose.setStyle(
            "-fx-background-color: #2ecc71; " +
            "-fx-background-radius: 6; " +
            "-fx-cursor: hand;"
        );
        btnClose.setOnMouseEntered(e -> btnClose.setStyle("-fx-background-color: #27ae60; -fx-background-radius: 6; -fx-cursor: hand;"));
        btnClose.setOnMouseExited(e -> btnClose.setStyle("-fx-background-color: #2ecc71; -fx-background-radius: 6; -fx-cursor: hand;"));
        btnClose.setOnAction(e -> stage.close());

        root.getChildren().addAll(headerBox, lblVersion, authorBox, sep1, lblSubtitle, featuresBox, sep2, btnClose);

        Scene scene = new Scene(root);
        UiScale.applyTo(scene);
        stage.setScene(scene);
        stage.show();
    }
}
