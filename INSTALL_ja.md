# インストールガイド — dfieldX

**Java 21 (LTS) 以上** が必要です。インストール後、ターミナルから次を実行してください:

```bash
java -jar dfieldX.jar
```

## Linux Wayland / KWin に関する注意

Wayland（KDE Plasma / KWin など）環境では、コンポジタの仕様によりダイアログの表示やフォーカス動作が X11 と異なる場合があります。必要に応じて `GDK_BACKEND=x11` を指定して実行してください。
