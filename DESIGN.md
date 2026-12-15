---
name: Urban Slate Academic Helpdesk
colors:
  surface: '#f9f9ff'
  surface-dim: '#d6dae6'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#eaedfa'
  surface-container-high: '#e5e8f4'
  surface-container-highest: '#dfe2ef'
  on-surface: '#171c24'
  on-surface-variant: '#44474d'
  inverse-surface: '#2c303a'
  inverse-on-surface: '#edf0fd'
  outline: '#74777e'
  outline-variant: '#c4c6ce'
  surface-tint: '#4e5f7a'
  primary: '#4c5d77'
  on-primary: '#ffffff'
  primary-container: '#647591'
  on-primary-container: '#fefcff'
  inverse-primary: '#b6c7e6'
  secondary: '#6c5b51'
  on-secondary: '#ffffff'
  secondary-container: '#f2dbcf'
  on-secondary-container: '#705f55'
  tertiary: '#625a57'
  on-tertiary: '#ffffff'
  tertiary-container: '#7c736f'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d4e3ff'
  primary-fixed-dim: '#b6c7e6'
  on-primary-fixed: '#091c33'
  on-primary-fixed-variant: '#374761'
  secondary-fixed: '#f5ded2'
  secondary-fixed-dim: '#d8c2b6'
  on-secondary-fixed: '#251912'
  on-secondary-fixed-variant: '#53443b'
  tertiary-fixed: '#ece0dc'
  tertiary-fixed-dim: '#cfc4c0'
  on-tertiary-fixed: '#201a18'
  on-tertiary-fixed-variant: '#4d4542'
  background: '#f9f9ff'
  on-background: '#171c24'
  surface-variant: '#dfe2ef'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 30px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system establishes a high-efficiency, disciplined service desk environment tailored for Universitas Bina Sarana (UBS). Departing strictly from generic campus portal tropes—such as standard traffic-light alert colors and hyper-saturated primaries—this interface embraces the philosophy of "Smarter, Cleaner, Faster" through a restrained, architectural, and deliberate aesthetic.

The visual direction draws from modern minimal corporate design and systematic utilitarianism:
- **Atmosphere:** Calm, architectural, objective, and high-trust. It treats student, faculty, and administrative tickets not as chaotic panic alerts, but as structured workflows moving steadily toward resolution.
- **Visual Discipline:** Zero noise. Hierarchy is established exclusively through value shifts, precise typographic tracking, low-contrast bounding containers, and a strictly disciplined 5-tone palette ("Urban Slate").
- **Clarity & Velocity:** Designed for institutional speed. Every ticket entry, triage step, status adjustment, and priority assignment utilizes rigid micro-interactions, deliberate spacing, and immediate clarity without visual fatigue.

## Colors

The system strictly adheres to the closed 5-tone "Urban Slate" palette. Universal color-coding norms (such as green for success or red for error) are systematically mapped onto purposeful tone contrasts within these 5 values. No additional saturated hues or external color shifts are permitted.

### Base Values
- **Canvas Base (`#E9E6E7`):** Muted warm slate grey. Acts as the global application canvas, backdrop layer, and structural negative space.
- **Surface Layer (`#FFFFFF`):** High-clarity white for cards, elevated data tables, form containers, dialog modals, and flyouts.
- **Deep Slate / Ink (`#5E5653`):** Primary text, major page headlines, persistent dark sidebar background, urgent/critical validation states, and "High" priority tags.
- **Slate Steel (`#6B7C98`):** Primary interactions, focused triggers, active navigation items, "Low" priority tags, and "Resolved" completion states.
- **Neutral Grey (`#7B7F8A`):** Structural borders (1px thin outlines), inactive iconography, secondary metadata labels, form placeholder text, and muted table headers.
- **Warm Taupe (`#AB978C`):** Secondary interactive accents, taxonomy category badges, "Medium" priority indicators, and "In Progress" active lifecycle tags.

### Semantic Badge & Status Matrix
- **Critical / High Priority / Validation Errors:** Background `#5E5653`, Text `#E9E6E7`, Border `none` (or hairline `#5E5653`).
- **Active / Medium Priority / In Progress:** Background `#AB978C`, Text `#FFFFFF`.
- **Closed / Low Priority / Resolved:** Background `#6B7C98`, Text `#FFFFFF`.
- **Pending / Open / Intake:** Background `#E9E6E7`, Border 1px solid `#7B7F8A`, Text `#5E5653`.

## Typography

The typographic pairing balances modern structural authority with hyper-legible tabular data handling. 

- **Display & Headings (Plus Jakarta Sans):** Selected for its crisp geometric terminals and contemporary, accessible feel. Used across section titles, view headers, ticket IDs, and primary modal headings.
- **Body & Interface Elements (Inter):** Utilized for forms, incident narratives, commentary, timestamps, tabular grid rows, and metadata.
- **Typographic Rules:**
  - High-level labels, ticket codes, and pill badges must render in `label-sm` or `label-md` with `font-weight: 600` and uppercase styling (`text-transform: uppercase; letter-spacing: 0.04em`) to maintain sharp readability.
  - Body copy colors must strictly alternate between `#5E5653` (primary reading) and `#7B7F8A` (metadata, helper text, and timestamps).

## Layout & Spacing

The layout is built upon the classic Bootstrap 12-column responsive fluid grid system, paired with consistent layout tokens to ensure rapid triage and operational focus.

### Layout Mechanics
- **Grid Architecture:** 12-column structure with fixed gutter scales. Component cards expand across designated column spans (e.g., Ticket Feed spans 8 columns, Detail/Metadata panel spans 4 columns; Form views span 6 or 8 columns centered).
- **Sidebar Integration:** Desktop layouts feature a persistent vertical navigation drawer (`260px` fixed width) styled in `#5E5653`, with the main content area occupying the fluid remainder across canvas background `#E9E6E7`.
- **Canvas Margins:**
  - Mobile (<768px): Outer canvas margin `1rem` (`16px`), single-column stack.
  - Tablet (768px - 1023px): Outer canvas margin `1.5rem` (`24px`), gutter `1rem`.
  - Desktop (>=1024px): Outer canvas margin `2rem` (`32px`), gutter `1.5rem` (`24px`), max container width `1440px`.
- **Component Padding Scale:**
  - Compact inputs and small controls use `space-xs` to `space-sm`.
  - Standard card interiors and table cells employ `space-md` or `space-lg`.
  - Hero headers and modal bodies utilize `space-xl`.

## Elevation & Depth

To preserve an agile, clean aesthetic ("Cleaner, Faster"), the design system avoids heavy drop shadows, colored glow overlays, and blurred skeuomorphism. Depth is communicated strictly via tonal layering and structural borders.

- **Flat Architectural Plan:** Primary surfaces (`#FFFFFF`) sit directly atop the canvas (`#E9E6E7`), enclosed by a crisp, hairline outline: `1px solid #7B7F8A`.
- **Modals & Overlays:** Elevated dialogs use `#FFFFFF` surfaces with a heavier boundary (`1px solid #5E5653`) accompanied by a subtle, restrained ambient shadow: `box-shadow: 0 8px 24px -4px rgba(94, 86, 83, 0.12)`.
- **Backdrop Dimmer:** Dialog modals trigger a neutral scrim overlay composed of `#5E5653` at `35%` opacity, focusing user intent during escalation confirmations or ticket submissions.
- **Zero-Shadow Default:** Tables, cards, headers, and form groups must not have ambient box-shadows. Visual separation relies solely on the contrast between `#E9E6E7` and `#FFFFFF` bound by `#7B7F8A`.

## Shapes

The shape system employs "Soft" corner architecture (`roundedness: 1`), projecting an institutional, engineered, and professional demeanour. Soft edges maintain focus without the overly playful aesthetic of heavy pill radiuses.

- **Base Radius (0.25rem / 4px):** Applied to form text inputs, select dropdowns, search bars, table containers, and standard functional action buttons.
- **Card Radius (0.5rem / 8px):** Applied to primary surface cards, modal viewports, detail panels, and global notification banners.
- **Badge & Tag Geometry (0.25rem / 4px):** Status badges, priority tags, and category chips retain tight 4px corners to look crisp and tabular.

## Components

### 1. Buttons & Triggers
- **Primary Action (New Ticket, Confirm, Submit):** Background `#6B7C98`, text `#FFFFFF`, border `none`. Hover state shifts to `#5E5653`. Focus outline: 2px offset `#6B7C98`.
- **Secondary Action (Cancel, Clear Filter):** Background transparent, text `#5E5653`, border `1px solid #7B7F8A`. Hover state shifts background to `#E9E6E7`.
- **Destructive / Urgent Action (Reject, Escalate Critical):** Background `#5E5653`, text `#E9E6E7`. Hover: `#7B7F8A`.

### 2. Status & Priority Badges
All badges have font size `11px`, font weight `600`, letter spacing `0.04em`, uppercase, and padding `4px 8px`:
- **Open Status:** Background `#E9E6E7`, border `1px solid #7B7F8A`, text `#5E5653`.
- **In Progress Status / Medium Priority:** Background `#AB978C`, text `#FFFFFF`, border `none`.
- **Resolved Status / Low Priority:** Background `#6B7C98`, text `#FFFFFF`, border `none`.
- **High Priority / Validation Alert:** Background `#5E5653`, text `#E9E6E7`, border `none`.

### 3. Cards & Panels
- **Structure:** Background `#FFFFFF`, border `1px solid #7B7F8A`, border-radius `8px`.
- **Header Divider:** Bottom border `1px solid #E9E6E7`. Card titles rendered in `headline-sm` with color `#5E5653`.

### 4. Input Fields & Form Controls
- **Default State:** Background `#FFFFFF`, border `1px solid #7B7F8A`, text `#5E5653`, border-radius `4px`, padding `8px 12px`. Placeholder text `#7B7F8A`.
- **Focus State:** Border `1.5px solid #6B7C98`, box-shadow `0 0 0 2px rgba(107, 124, 152, 0.2)`.
- **Error State:** Border `1.5px solid #5E5653`. Error validation helper text displays in `#5E5653` using `label-sm` with a warning icon in `#5E5653`.

### 5. Checkboxes & Radio Buttons
- **Frame:** 16px square or circle, background `#FFFFFF`, border `1.5px solid #7B7F8A`.
- **Checked State:** Background `#6B7C98`, checkmark/bullet `#FFFFFF`, border `1.5px solid #6B7C98`.

### 6. Data Tables & Lists (Ticket Feed)
- **Table Container:** Surface `#FFFFFF` enclosed in `1px solid #7B7F8A` with inner row dividers `1px solid #E9E6E7`.
- **Table Head:** Background `#E9E6E7`, text `#7B7F8A`, font weight `600`, text-transform `uppercase`, font size `12px`.
- **Row Interaction:** Hover state triggers a background transition to `#E9E6E7` at `50%` opacity. Active or selected rows display a 3px vertical accent indicator on the leftmost edge in `#6B7C98`.