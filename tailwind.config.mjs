/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        Default: {
          Dark: "rgba(2, 2, 3, 1)",
          White: "rgba(255, 255, 255, 1)",
        },

        Primary: {
          200: "rgba(73, 58, 191, 0.6)",
          400: "rgba(73, 58, 191, 1)",
          500: "rgba(91, 73, 239, 1)",
          800: "rgba(239, 237, 253, 1)",
        },
        Secondary: {
          500: "rgba(255, 222, 190, 1)",
        },
        Grey: {
          500: "rgba(96, 96, 108, 1)",
          600: "rgba(169, 169, 178, 1)",
          700: "rgba(223, 223, 226, 1)",
          800: "rgba(244, 244, 245, 1)",
        },
        Warning: {
          400: "rgba(191, 120, 58, 1)",
          500: "rgba(239, 150, 73, 1)",
          800: "rgba(253, 245, 237, 1)",
        },
        Error: {
          400: "rgba(191, 58, 58, 1)",
          500: "rgba(239, 73, 73, 1)",
          800: "rgba(253, 237, 237, 1)",
        },
        Success: {
          400: "rgba(13, 150, 104, 1)",
          500: "rgba(16, 188, 131, 1)",
          800: "rgba(231, 248, 243, 1)",
        },
        Others: {
          Pink: "rgba(239, 73, 148, 1)",
        },
      },
      screens: {
        xs: "320px",
        sm: "640px",
        md: "768px",
        lg: "1024px",
        xl: "1280px",
        "2xl": "1536px",
        "3xl": "1700px",
      },
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.75rem" }],
        xl: ["1.25rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.5rem", { lineHeight: "2rem" }],
      },
    },
    fontFamily: {
      cabinet: ["CabinetGrotesk", "Arial", "Helvetica", "sans-serif"],
      satoshi: ["Satoshi", "Arial", "Helvetica", "sans-serif"],
    },
    keyframes: {
      fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
      fadeOut: { from: { opacity: 1 }, to: { opacity: 0 } },
      slideUp: {
        from: { opacity: 0, transform: "translateY(20px)" },
        to: { opacity: 1, transform: "translateY(0)" },
      },
      spin: { to: { transform: "rotate(360deg)" } },
    },
    animation: {
      "fade-in": "fadeIn 0.3s ease-out",
      "fade-out": "fadeOut 0.3s ease-out",
      slideUp: "slideUp 0.3s ease-out",
      spin: "spin 0.8s linear infinite",
    },
  },
};

export default config;
