package com.dfield;

import com.dfield.util.I18n;
import com.dfield.util.UiScale;

import com.dfield.ui.MainWindow;
import javafx.application.Application;
import javafx.scene.Scene;
import javafx.geometry.Rectangle2D;
import javafx.stage.Screen;
import javafx.stage.Stage;
import javafx.scene.image.Image;

public class MainApp extends Application {

    @Override
    public void start(Stage primaryStage) {
        MainWindow mainWindow = new MainWindow();
        Rectangle2D bounds = Screen.getPrimary().getVisualBounds();
        double initW = Math.min(1360.0, Math.max(960.0, bounds.getWidth() * 0.85));
        double initH = Math.min(940.0, Math.max(720.0, bounds.getHeight() * 0.88));
        Scene scene = new Scene(mainWindow, initW, initH);

        if (getClass().getResource("/css/style.css") != null) {
            scene.getStylesheets().add(getClass().getResource("/css/style.css").toExternalForm());
        }

        primaryStage.setTitle(I18n.get("app.title"));
        UiScale.applyTo(scene);
        UiScale.addListener(() -> UiScale.applyTo(scene));
        primaryStage.setScene(scene);
        primaryStage.setMinWidth(920);
        primaryStage.setMinHeight(700);

        var iconStream = getClass().getResourceAsStream("/icons/dfieldX_icon.png");
        if (iconStream != null) {
            primaryStage.getIcons().add(new Image(iconStream));
        }

        primaryStage.show();
    }

    public static void main(String[] args) {
        launch(args);
    }
}
