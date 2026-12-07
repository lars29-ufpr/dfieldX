> **Language / Idioma:** [English](INSTALL.md) | [Português](INSTALL_pt_BR.md) | [Español](INSTALL_es.md) | [Français](INSTALL_fr.md) | [Русский](INSTALL_ru.md) | [Български](INSTALL_bg.md) | [Українська](INSTALL_uk.md) | [Deutsch](INSTALL_de.md) | [Italiano](INSTALL_it.md) | **日本語** | [简体中文](INSTALL_zh.md)

# インストールガイド

# dfieldX および pplaneX

このガイドでは、Windows、macOS、および Linux 上で dfieldX と pplaneX をインストールして実行する方法を説明します。

これらのアプリケーションには **Java 21 以上** が必要です。

事前の Java インストールは不要です。このガイドでは、お使いのコンピュータにまだ Java がインストールされていないことを前提としています。

---

# 1. アプリケーションのダウンロード

GitHub から最新リリースをダウンロードします：

- dfieldX: https://tinyurl.com/difieldx-ufpr

- pplaneX: https://tinyurl.com/pplanex-ufpr

ダウンロードした JAR ファイルは、デスクトップやダウンロードフォルダなど、後で見つけやすい場所に保存してください。

---

# 2. Windows

## Java のインストール

1. Web ブラウザを開きます。
2. https://adoptium.net/ にアクセスします。
3. Windows x64 用の Eclipse Temurin Java 21 LTS をダウンロードします。
4. ダウンロードしたインストーラーを実行します。
5. 「Custom Setup（カスタムセットアップ）」で、「Add to PATH」および「Associate .jar files」が有効になっていることを確認します。
6. インストールを完了します。

## インストールの確認

コマンドプロンプトを開き、次を実行します：

    java -version

バージョン 21 以上であればすべてサポートされています。

## アプリケーションの実行

    java -jar dfieldX.jar

または

    java -jar pplaneX.jar

---

# 3. macOS

## Java のインストール
1. https://adoptium.net/ にアクセスします。
2. macOS 用の最新 Java LTS（21 以上）をダウンロードします。
  - *ヒント：* `.dmg` インストーラーを選択してください（Intel Mac の場合は `jdk-21_macos-x64_bin.dmg`、Apple Silicon M1/M2/M3/M4 の場合は `aarch64` 版）。
3. インストーラーを実行し、画面の指示に従います。

## アプリケーションの整理
整理しやすくするため、お使いの Mac のアーキテクチャに合わせた JAR ファイルを **アプリケーション（Applications）** フォルダに移動することをお勧めします：
- Intel Mac (`x86_64`): `dfieldX-mac-intel.jar` / `pplaneX-mac-intel.jar`
- Apple Silicon (`arm64` / M1–M4): `dfieldX-mac-arm64.jar` / `pplaneX-mac-arm64.jar

## 初回起動（Gatekeeper の許可）
macOS には、未確認の開発元からのアプリケーションをブロックするセキュリティ機能があります。初めて `.jar` ファイルをダブルクリックすると、警告が表示されて開けないことがあります。

1. 初回はファイルを **ダブルクリックしないでください**。
2. 代わりに、`.jar` ファイルを **右クリック**（または Control キーを押しながらクリック）し、コンテキストメニューから **開く（Open）** を選択します。
3. 確認ダイアログが表示されたら、もう一度 **開く（Open）** をクリックします。
4. **通常の使用：** この操作が必要なのは初回のみです。2回目以降は、`.jar` ファイルをダブルクリックするだけで通常通り起動できます。

## ターミナルからの実行（代替方法）
コマンドラインを使用する場合は、ターミナルを開いてお使いの Mac のアーキテクチャに対応する JAR を実行します：
- Apple Silicon: `java -jar dfieldX-mac-arm64.jar` または `java -jar pplaneX-mac-arm64.jar`
- Intel: `java -jar dfieldX-mac-intel.jar` または `java -jar pplaneX-mac-intel.jar
- または汎用名にリネームしている場合: `java -jar dfieldX.jar` または `java -jar pplaneX.jar`

---

# 4. Linux (Ubuntu, Debian, Linux Mint)

Java のインストール：

    sudo apt update
    sudo apt install openjdk-21-jre

確認：

    java -version

実行：

    java -jar dfieldX.jar

または

    java -jar pplaneX.jar

---

# 5. Linux (Fedora, Rocky Linux, AlmaLinux)

Java のインストール：

    sudo dnf install java-21-openjdk

確認：

    java -version

実行：

    java -jar dfieldX.jar

または

    java -jar pplaneX.jar

---

# 6. Linux (Arch Linux, Manjaro)

Java のインストール：

    sudo pacman -S jre21-openjdk

確認：

    java -version

実行：

    java -jar dfieldX.jar

または

    java -jar pplaneX.jar

---

# トラブルシューティング

## JAR ファイルをダブルクリックしても何も起きない場合

ターミナルからアプリケーションを実行してください：

    java -jar dfieldX.jar

または

    java -jar pplaneX.jar

## Unsupported Class Version エラー

Java 21 以上をインストールしてください。

## Linux における Wayland / KWin の動作について

**Wayland** を使用している Linux デスクトップ（**KWin** を搭載した KDE Plasma など）では、Wayland コンポジタの制限により、モーダルダイアログや子ウィンドウの動作が X11 と若干異なる場合があります。Wayland/KWin 環境でダイアログやウィンドウが中央に配置されない、または期待通りにフォーカスされない場合は、`GDK_BACKEND=x11` を指定して実行するか、X11 セッションで試してください。

## アプリケーションが起動しない場合

次を確認し：

    java -version

表示されたエラーメッセージを開発者に報告してください。
