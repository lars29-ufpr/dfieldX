> **Language / Idioma:** [English](README.md) | [Português](README_pt_BR.md) | [Español](README_es.md) | [Français](README_fr.md) | [Русский](README_ru.md) | [Български](README_bg.md) | [Українська](README_uk.md) | [Deutsch](README_de.md) | [Italiano](README_it.md) | [日本語](README_ja.md) | **简体中文**

---

# dfieldX — 一维常微分方程的数值与定性分析

**dfieldX** 是一款基于 Java 21 与 JavaFX 构建的现代化交互式桌面应用程序，用于一阶标量常微分方程（ODE）的数值仿真、方向场可视化以及定性分析：

$$x' = \frac{dx}{dt} = f(t, x)$$

受莱斯大学 **John C. Polking** 教授为 MATLAB 开发的经典教学软件 `dfield` 启发，**dfieldX** 从零重新构建，以提供卓越的计算性能、GPU 加速的现代化界面以及跨平台通用可移植性（Linux、Windows 和 macOS）。

---

## 安装与快速开始

**dfieldX** 以自包含可执行 JAR 文件形式分发，需要 **Java 21 (LTS) 或更高版本**。

如果您尚未安装 Java，或需要针对您操作系统（Windows、macOS 或 Linux）的分步安装指导，请参阅安装指南：

- **[安装指南 (简体中文)](INSTALL_zh.md)**

### 运行应用程序

安装 Java 21 或更高版本后，在终端中运行：

    java -jar dfieldX.jar

---

## 核心功能

- **高清方向场：** 平滑的斜率线段矢量渲染，支持长度归一化以及按斜率强度着色。
- **高精度自适应数值积分：**
  - 标准定步长与自适应步长求解器（Dormand-Prince / Runge-Kutta 4阶与5阶法、经典 RK4 法以及 Euler 法）。
  - 在整个实数域 $\mathbb{R}$ 上原生计算实立方根函数（$\text{cbrt}$），消除分支切割引起的相位伪影。
- **自动化定性分析：**
  - 平衡点的数值求解（$f(t, x^*) = 0$）。
  - 线性稳定性分类（吸引子、排斥子以及半稳定点／鞍点）。
  - 通过 *Marching Squares* 等值线算法自动绘制等倾线。
  - 面向自治方程的辅助相线图（$x' \text{ vs } x$）。
- **精选内置模型库：** 收录 22 个预设经典模型，涵盖：
  - 生物数学与种群动力学（Logistic 增长、Allee 效应、Gompertz 模型、恒定努力捕捞与固定配额捕捞）。
  - 经典力学与物理学（线性及二次阻力下的自由落体、RC 电路、牛顿冷却定律）。
  - 化学反应动力学与基础常微分方程基准测试。
- **实时参数滑块：** 交互式滑块控件，支持动态调节参数与连续分岔探索。
- **矢量与高分辨率位图导出：**
  - 纯可缩放矢量图形（**SVG**），适用于论文出版级插图与 LaTeX 集成。
  - 支持透明背景（RGBA Alpha 通道）的高 DPI 位图导出（**PNG**）。
- **通用跨平台 Fat JAR：** 自包含可执行文件，内置适用于 **Linux (x86_64)**、**Windows (x86_64)** 以及 **macOS (Apple Silicon M 系列与 Intel x86_64)** 的原生平台图形库。

---

## 环境要求

运行预编译二进制文件仅需 **Java 运行时环境（JRE）或 JDK 21 及以上版本**。

运行以下命令验证本地 Java 安装：

    java -version

## Linux 桌面与 Wayland / KWin 说明

在运行 **Wayland** 的 Linux 桌面会话（例如 KDE Plasma / **KWin**）中，由于合成器窗口规则的限制，二级对话框或窗口定位的行为可能与 X11 略有不同。如果在 Wayland/KWin 下发现窗口位置或焦点异常，可尝试在 X11 会话下测试，或使用 `-Dglass.platform=gtk` / `GDK_BACKEND=x11` 启动以排查合成器行为。

## 致谢与许可证

本项目是基于原始 dfield 与 pplane 软件（版权归莱斯大学 John C. Polking 所有）及其各自 Java 版（Joel Castellanos）的教育扩展版本。本软件在尊重原作者工作的前提下非营利分发，供教育机构教学与研究使用。
