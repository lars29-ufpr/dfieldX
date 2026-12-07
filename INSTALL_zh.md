> **Language / Idioma:** [English](INSTALL.md) | [Português](INSTALL_pt_BR.md) | [Español](INSTALL_es.md) | [Français](INSTALL_fr.md) | [Русский](INSTALL_ru.md) | [Български](INSTALL_bg.md) | [Українська](INSTALL_uk.md) | [Deutsch](INSTALL_de.md) | [Italiano](INSTALL_it.md) | [日本語](INSTALL_ja.md) | **简体中文**

# 安装指南

# dfieldX 与 pplaneX

本指南介绍如何在 Windows、macOS 和 Linux 上安装与运行 dfieldX 和 pplaneX。

这些应用程序需要 **Java 21 或更高版本**。

无需预先安装 Java。本指南假设您的计算机尚未安装 Java。

---

# 1. 下载应用程序

从 GitHub 下载最新版本：

- dfieldX: https://tinyurl.com/difieldx-ufpr

- pplaneX: https://tinyurl.com/pplanex-ufpr

将下载的 JAR 文件保存到便于日后查找的位置，例如桌面（Desktop）或下载（Downloads）文件夹。

---

# 2. Windows

## 安装 Java

1. 打开 Web 浏览器。
2. 访问：https://adoptium.net/
3. 下载适用于 Windows x64 的 Eclipse Temurin Java 21 LTS。
4. 运行下载的安装程序。
5. 在“Custom Setup（自定义安装）”中，确保勾选“Add to PATH”和“Associate .jar files”。
6. 完成安装。

## 验证安装

打开命令提示符（Command Prompt）并运行：

    java -version

支持 21 及以上的任何版本。

## 运行应用程序

    java -jar dfieldX.jar

或

    java -jar pplaneX.jar

---

# 3. macOS

## 安装 Java
1. 访问 https://adoptium.net/
2. 下载适用于 macOS 的最新 Java LTS（21 或更高版本）。
  - *提示：* 请选择 `.dmg` 安装包（Intel 芯片 Mac 请选择 `jdk-21_macos-x64_bin.dmg`，Apple Silicon M1/M2/M3/M4 请选择对应的 `aarch64` 版本）。
3. 运行安装程序并按照屏幕提示完成安装。

## 整理应用程序
为了便于管理，建议将对应您 Mac 架构的 JAR 文件移动到 **应用程序（Applications）** 文件夹中：
- Intel Mac (`x86_64`): `dfieldX-mac-intel.jar` / `pplaneX-mac-intel.jar`
- Apple Silicon (`arm64` / M1–M4): `dfieldX-mac-arm64.jar` / `pplaneX-mac-arm64.jar

## 首次运行（绕过 Gatekeeper 安全限制）
macOS 包含一项安全功能，会阻止来自未识别开发者的应用程序运行。如果您首次直接双击 `.jar` 文件，macOS 将显示警告并阻止其打开。

1. 首次启动时 **请勿双击** 该文件。
2. 改为 **右键单击**（或按住 Control 键单击）`.jar` 文件，并在上下文菜单中选择 **打开（Open）**。
3. 此时会弹出确认对话框，请再次点击 **打开（Open）**。
4. **日常使用：** 此操作仅需执行一次。之后只需直接双击 `.jar` 文件即可正常启动应用程序。

## 通过终端运行（替代方式）
如果您习惯使用命令行，请打开终端（Terminal）并运行对应架构的 JAR：
- Apple Silicon: `java -jar dfieldX-mac-arm64.jar` 或 `java -jar pplaneX-mac-arm64.jar`
- Intel: `java -jar dfieldX-mac-intel.jar` 或 `java -jar pplaneX-mac-intel.jar
- 或在重命名为通用名称时: `java -jar dfieldX.jar` 或 `java -jar pplaneX.jar`

---

# 4. Linux (Ubuntu, Debian, Linux Mint)

安装 Java：

    sudo apt update
    sudo apt install openjdk-21-jre

验证：

    java -version

运行：

    java -jar dfieldX.jar

或

    java -jar pplaneX.jar

---

# 5. Linux (Fedora, Rocky Linux, AlmaLinux)

安装 Java：

    sudo dnf install java-21-openjdk

验证：

    java -version

运行：

    java -jar dfieldX.jar

或

    java -jar pplaneX.jar

---

# 6. Linux (Arch Linux, Manjaro)

安装 Java：

    sudo pacman -S jre21-openjdk

验证：

    java -version

运行：

    java -jar dfieldX.jar

或

    java -jar pplaneX.jar

---

# 故障排除

## 双击 JAR 文件无反应

请从终端运行应用程序：

    java -jar dfieldX.jar

或

    java -jar pplaneX.jar

## Unsupported Class Version 错误

请安装 Java 21 或更高版本。

## Linux 下的 Wayland / KWin 行为说明

在使用 **Wayland** 的 Linux 桌面环境（例如带有 **KWin** 的 KDE Plasma）中，由于 Wayland 合成器的限制，模态对话框和子窗口的行为可能与 X11 略有不同。如果对话框或窗口在 Wayland/KWin 下未能按预期居中或获取焦点，可尝试使用 `GDK_BACKEND=x11` 运行，或在 X11 会话下进行测试。

## 应用程序无法启动

请检查：

    java -version

并将出现的错误信息报告给开发者。
