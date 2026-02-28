# 🎨 Vector Forge - Bulk Image to SVG Converter

![Vector Forge Hero](https://placehold.co/1200x400/171925/54d7f6?text=Vector+Forge+-+Triad+OS+Edition)

**Vector Forge** is a highly optimized, client-side application designed to convert raster images (JPG/PNG) into pure, infinitely scalable Scalable Vector Graphics (SVG). Built specifically for the **Triad OS Micro-Frontend Architecture**, this tool processes everything directly in the browser's memory—ensuring 100% data privacy and blazing-fast execution without relying on external servers.

🔥 **Try the Live App on Flowork OS:** [https://floworkos.com/flow/image-to-svg-converter](https://floworkos.com/flow/image-to-svg-converter)

---

## ✨ Core Features

* **⚡ Instant Bulk Conversion:** Drag and drop dozens of images at once. The engine will recursively queue and convert your entire gallery in real-time.
* **🔒 100% Client-Side Processing:** No servers, no APIs, no data breaches. All mathematical tracing and SVG generation happen inside your local browser memory. Fully functional offline.
* **🎨 Progressive Vector Tuning:** * **Colors:** Limit the palette from 2 to 64 colors for stylistic control and smaller file sizes.
    * **Blur (Smooth):** Pre-process dusty raster images to generate elegant, smooth vector curves.
    * **Clean Noise:** Automatically detect and discard dirty compression artifacts (like JPEG specks).
* **🖐️ Pro Canvas Gestures:** Built-in Vanilla JS engine for seamless pan (drag) and zoom (wheel/pinch) interactions on the generated SVGs.
* **🌍 Multi-Language Ready:** Fully integrated with `i18n.json` for dynamic localization (ID/EN) without hardcoded text in the DOM.

---

## 🛠️ Use Cases

1.  **Web Developers:** Mass-optimize web assets to SVG for retina-ready, fast-loading UI components.
2.  **Graphic Designers:** Instantly trace hand-drawn sketches or low-res client logos into editable digital vector assets.
3.  **Printing & Apparel:** Extract clean, mathematically precise cutting paths from pixelated source files.

---

## 🏗️ Architecture & Tech Stack

This application is built using the **9 Pillars of Gummy V5.3 (Triad OS Edition)** design philosophy.

* **Core Engine:** Vanilla JavaScript + DOM Manipulation.
* **Vector Tracer:** [`imagetracerjs`](https://github.com/jankovicsandras/imagetracerjs) (Injected dynamically via DOM).
* **State Management:** Reactive Object State without heavy frameworks.
* **OS Integration:** Triad OS Bridge (`this.sys.t`, `this.sys.setActionDock`, `this.sys.download`, `this.sys.copy`).
* **UI/UX:** Super Gummy Aesthetics (Deep border-radius, carved inputs, dynamic Action Dock routing).


### Directory Structure

```text
/image-to-svg-converter
├── manifest.json       # OS Registry & App Metadata
├── i18n.json           # Localization Dictionary (ID/EN)
├── template.html       # Pure View (HTML/CSS) - No Shell Rendering
└── logic.js            # Core State, ImageTracer Integration, and OS Bridge