# 安装指南 — dfieldX

需要 **Java 21 (LTS) 或更高版本**。安装完成后，在终端中运行:

```bash
java -jar dfieldX.jar
```

## Linux Wayland / KWin 说明

在运行 **Wayland**（如 KDE Plasma / KWin）的 Linux 桌面上，弹窗与窗口行为可能与 X11 略有不同。如遇窗口定位或焦点异常，可尝试使用 `GDK_BACKEND=x11` 运行。
