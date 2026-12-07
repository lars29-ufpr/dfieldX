> **Language / Idioma:** **English** | [Português](README_pt_BR.md) | [Español](README_es.md) | [Français](README_fr.md) | [Русский](README_ru.md) | [Български](README_bg.md) | [Українська](README_uk.md) | [Deutsch](README_de.md) | [Italiano](README_it.md) | [日本語](README_ja.md) | [简体中文](README_zh.md)

---

# dfieldX — Numerical and Qualitative Analysis of 1D ODEs

**dfieldX** is a modern, interactive desktop application built with Java 21 and JavaFX for numerical simulation, direction field visualization, and qualitative analysis of first-order scalar Ordinary Differential Equations (ODEs):

$$x' = \frac{dx}{dt} = f(t, x)$$

Inspired by the classic educational software `dfield` originally developed by **John C. Polking** (Rice University) for MATLAB, **dfieldX** was rebuilt from scratch to deliver high computational performance, a modern GPU-accelerated interface, and universal cross-platform portability (Linux, Windows, and macOS).

---

## 📥 Installation & Quick Start

**dfieldX** is distributed as a self-contained executable JAR and requires **Java 21 (LTS) or newer**.

If you do not have Java installed or need step-by-step guidance for your operating system (Windows, macOS, or Linux), see our installation guides:

- 📖 **[Installation Guide (English)](INSTALL.md)**

### Running the Application

Once Java 21+ is installed, run from your terminal:

```bash
java -jar dfieldX.jar
```

---

## 🚀 Key Features

- **High-Definition Direction Fields:** Smooth vector rendering of slope segments with options for length normalization and slope-intensity coloring.
- **High-Precision Adaptive Numerical Integration:**
  * Standard and adaptive step-size solvers (Dormand-Prince / Runge-Kutta 4th and 5th order, standard RK4, and Euler).
  * Native real-domain evaluation of the real cube root function ($\text{cbrt}$) across all $\mathbb{R}$, eliminating branch-cut phase artifacts.
- **Automated Qualitative Analysis:**
  * Numerical equilibrium solving ($f(t, x^*) = 0$).
  * Linear stability classification (attractors, repellers, and semi-stable/saddle points).
  * Automatic isocline tracing via the *Marching Squares* contouring algorithm.
  * Auxiliary phase-line diagram ($x' \text{ vs } x$) for autonomous equations.
- **Curated Built-in Model Gallery:** A collection of 22 preconfigured models spanning:
  * Biomathematics and Population Dynamics (Logistic growth, Allee effect, Gompertz, constant-effort and fixed-quota harvesting).
  * Classical Mechanics and Physics (Free fall with linear and quadratic drag, RC circuits, Newton's law of cooling).
  * Chemical kinetics and foundational ODE benchmarks.
- **Real-Time Parameter Sliders:** Interactive slider controls for dynamic parameter tuning and continuous bifurcation exploration.
- **Vector and High-Resolution Raster Export:**
  * Pure scalable vector graphics (**SVG**) for publication-grade figures and LaTeX integration.
  * High-DPI raster export (**PNG**) with transparent background (RGBA alpha channel) support.
- **Universal Cross-Platform Fat JAR:** Self-contained executable bundling native platform graphics binaries for **Linux (x86_64)**, **Windows (x86_64)**, and **macOS (Apple Silicon M-Series and Intel x86_64)**.

---

## 📋 Prerequisites

To run the pre-built binary, only a **Java Runtime Environment (JRE) or JDK version 21 or higher** is required.

Verify your local Java installation by running:
```bash
java -version
```

## Linux Desktop & Wayland / KWin Note

On Linux sessions running **Wayland** (such as KDE Plasma / **KWin**), secondary dialogs or window positioning may follow compositor rules slightly differently from X11. If you notice any window placement or focus quirk under Wayland/KWin, testing on an X11 session or launching with `-Dglass.platform=gtk` / `GDK_BACKEND=x11` can help isolate compositor behavior.

## Credits and License

This project is an educational expansion based on the original dfield and pplane software (copyright John C. Polking, Rice University) and their respective Java versions (Joel Castellanos). Distributed for use in educational institutions, without profit, respecting the original authors' work.
