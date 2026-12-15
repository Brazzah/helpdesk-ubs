const forms = require('@tailwindcss/forms');
const containerQueries = require('@tailwindcss/container-queries');

const campusTheme = {
  extend: {
    colors: {
      background: "#f9f9ff",
      "surface-dim": "#d6dae6",
      "on-primary": "#ffffff",
      "on-primary-fixed": "#091c33",
      "secondary-fixed": "#f5ded2",
      "tertiary-container": "#7c736f",
      "on-tertiary-fixed-variant": "#4d4542",
      "primary-fixed-dim": "#b6c7e6",
      "inverse-primary": "#b6c7e6",
      "tertiary-fixed": "#ece0dc",
      "surface-container-highest": "#dfe2ef",
      "surface-container-lowest": "#ffffff",
      surface: "#f9f9ff",
      "on-primary-fixed-variant": "#374761",
      "outline-variant": "#c4c6ce",
      "on-surface-variant": "#44474d",
      "secondary-container": "#f2dbcf",
      "on-tertiary-container": "#fffbff",
      "surface-container": "#eaedfa",
      "on-error": "#ffffff",
      secondary: "#6c5b51",
      "on-secondary-container": "#705f55",
      "surface-variant": "#dfe2ef",
      "on-secondary-fixed-variant": "#53443b",
      primary: "#4c5d77",
      "error-container": "#ffdad6",
      "on-primary-container": "#fefcff",
      outline: "#74777e",
      "on-error-container": "#93000a",
      "primary-fixed": "#d4e3ff",
      "surface-container-high": "#e5e8f4",
      "primary-container": "#647591",
      "surface-container-low": "#f0f3ff",
      error: "#ba1a1a",
      "on-tertiary-fixed": "#201a18",
      "secondary-fixed-dim": "#d8c2b6",
      "on-surface": "#171c24",
      "surface-tint": "#4e5f7a",
      tertiary: "#625a57",
      "on-secondary": "#ffffff",
      "surface-bright": "#f9f9ff",
      "inverse-surface": "#2c303a",
      "inverse-on-surface": "#edf0fd",
      "on-secondary-fixed": "#251912",
      "tertiary-fixed-dim": "#cfc4c0",
      "on-background": "#171c24",
      "on-tertiary": "#ffffff"
    },
    borderRadius: {
      DEFAULT: "0.125rem",
      lg: "0.25rem",
      xl: "0.5rem",
      full: "0.75rem"
    },
    spacing: {
      "space-md": "1rem",
      "space-xs": "0.25rem",
      "margin-mobile": "1rem",
      "space-xl": "2rem",
      margin: "2rem",
      "gutter-sm": "1rem",
      "space-sm": "0.5rem",
      gutter: "1.5rem",
      "space-lg": "1.5rem"
    },
    fontFamily: {
      "body-lg": [
        "Inter"
      ],
      "label-lg": [
        "Inter"
      ],
      "display-lg": [
        "Plus Jakarta Sans"
      ],
      "label-sm": [
        "Inter"
      ],
      "headline-lg-mobile": [
        "Plus Jakarta Sans"
      ],
      "headline-md": [
        "Plus Jakarta Sans"
      ],
      "label-md": [
        "Inter"
      ],
      "display-lg-mobile": [
        "Plus Jakarta Sans"
      ],
      "body-sm": [
        "Inter"
      ],
      "headline-sm": [
        "Plus Jakarta Sans"
      ],
      "headline-lg": [
        "Plus Jakarta Sans"
      ],
      "body-md": [
        "Inter"
      ]
    },
    fontSize: {
      "body-lg": [
        "16px",
        {
          lineHeight: "24px",
          fontWeight: "400"
        }
      ],
      "label-lg": [
        "14px",
        {
          lineHeight: "20px",
          fontWeight: "500"
        }
      ],
      "display-lg": [
        "36px",
        {
          lineHeight: "44px",
          fontWeight: "700"
        }
      ],
      "label-sm": [
        "11px",
        {
          lineHeight: "14px",
          fontWeight: "600"
        }
      ],
      "headline-lg-mobile": [
        "22px",
        {
          lineHeight: "30px",
          fontWeight: "600"
        }
      ],
      "headline-md": [
        "20px",
        {
          lineHeight: "28px",
          fontWeight: "600"
        }
      ],
      "label-md": [
        "12px",
        {
          lineHeight: "16px",
          fontWeight: "600"
        }
      ],
      "display-lg-mobile": [
        "28px",
        {
          lineHeight: "36px",
          fontWeight: "700"
        }
      ],
      "body-sm": [
        "12px",
        {
          lineHeight: "16px",
          fontWeight: "400"
        }
      ],
      "headline-sm": [
        "16px",
        {
          lineHeight: "24px",
          fontWeight: "600"
        }
      ],
      "headline-lg": [
        "28px",
        {
          lineHeight: "36px",
          fontWeight: "600"
        }
      ],
      "body-md": [
        "14px",
        {
          lineHeight: "20px",
          fontWeight: "400"
        }
      ]
    }
  }
};

const adminColors = {
  tertiary: "#4c5d77",
  "on-tertiary-container": "#ffffff",
  "tertiary-container": "#60718b",
  "secondary-container": "#dce5f2",
  secondary: "#60718b",
  "on-secondary-container": "#314760"
};
const dashboardColors = {
  "trend-incoming": "#6c5b51"
};

const loginTheme = {
  extend: {
    colors: {
      ubs: {
        primary: "#60728c",
        primaryHover: "#516177",
        primaryActive: "#455367",
        border: "#d2d7df",
        tabInactive: "#ebedf0"
      }
    }
  }
};

const profiles = {
  civitas: {
    pages: ['./beranda-pengaduan.html'],
    theme: campusTheme,
    plugins: [],
  },
  login: {
    pages: ['./login-admin.html'],
    theme: loginTheme,
    plugins: [forms, containerQueries],
  },
  dashboard: {
    pages: ['./dashboard-manajemen.html'],
    theme: adminTheme(dashboardColors),
    plugins: [forms, containerQueries],
  },
  admin: {
    pages: ['./antrean-prioritas.html', './direktori-tiket.html'],
    theme: adminTheme(),
    plugins: [],
  },
};

function adminTheme(extraColors = {}) {
  return {
    extend: {
      ...campusTheme.extend,
      colors: { ...campusTheme.extend.colors, ...adminColors, ...extraColors },
    },
  };
}

const profile = profiles[process.env.UBS_CSS_PROFILE || 'civitas'];

module.exports = {
  darkMode: 'class',
  content: [...profile.pages, './js/**/*.js'],
  theme: profile.theme,
  plugins: profile.plugins,
};
