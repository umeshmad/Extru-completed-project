# Extru Design System: Cyber-Industrial Glass

This document outlines the visual language and UI/UX theme for the Extru platform.

## Core Philosophy
The design follows a **Cyber-Industrial Glass** aesthetic. It combines the precision of industrial monitoring with a futuristic, clean digital interface. 

### Key Principles:
- **Clarity above all**: Data should be easy to read at a glance.
- **Depth & Layers**: Use glassmorphism and subtle shadows to create a sense of hierarchy.
- **Micro-interactions**: Every action should have a meaningful, smooth transition.

---

## Color Palette (OKLCH)

| Role | Color (OKLCH) | Description |
| :--- | :--- | :--- |
| **Background** | `oklch(0.12 0.01 250)` | Deep Obsidian Space |
| **Foreground** | `oklch(0.98 0.01 250)` | Off-white text for readability |
| **Card** | `oklch(0.18 0.01 250 / 0.5)` | Semitransparent glass |
| **Primary** | `oklch(0.70 0.15 250)` | Tech Cyan for primary actions |
| **Accent** | `oklch(0.60 0.20 300)` | Electric Purple for highlights |
| **Muted** | `oklch(0.50 0.02 250 / 0.2)` | Subtle secondary elements |

---

## Design Tokens

### Glassmorphism
- **Backdrop Blur**: `blur-xl` or `blur-2xl`.
- **Border**: `1px solid oklch(1 0 0 / 0.1)`.
- **Glow**: Subtle inner shadows or outer glows for active elements.

### Typography
- **Headings**: Geist Sans SemiBold / Bold.
- **Body**: Geist Sans Regular.
- **Data/Monospaced**: Geist Mono.

### Shadows & Depth
- **Level 1**: `box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);`
- **Level 2 (Active)**: `box-shadow: 0 0 20px oklch(0.70 0.15 250 / 0.2);`

---

## UI Components Guidelines

### Buttons
- **Primary**: Gradient backgrounds (`from-cyan-500 to-blue-600`) with white text.
- **Secondary**: Glass background, thin border, blue-ish glow on hover.

### Inputs
- Background: `oklch(1 0 0 / 0.05)`.
- Focus: `border-primary` with a subtle outer ring glow.

### Transitions
- Use `framer-motion` for layout transitions.
- Standard timing: `200ms` for hover, `400ms` for page entries.
