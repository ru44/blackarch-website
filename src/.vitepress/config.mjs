import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vitepress";
import { matrixIcon } from "./icons.mjs";
import { createSeo } from "./seo.mjs";

const REPO_URL = "https://github.com/ru44/blackarch-website";
// Where the site is published. Set SITE_URL to build for another address, for
// example SITE_URL=https://blackarch.org/ pnpm build
const SITE_URL = (process.env.SITE_URL ?? "https://ru44.github.io/blackarch-website/").replace(
  /\/?$/,
  "/",
);
const BASE = new URL(SITE_URL).pathname;
const SITE_TITLE = "BlackArch Linux";
const SITE_DESCRIPTION =
  "BlackArch Linux is a penetration testing distribution for penetration testers and security researchers.";
const EDIT_PATTERN = `${REPO_URL}/edit/main/src/content/:path`;

// Language names, nav labels and UI strings for every translated locale.
// The English labels below are the source; src/i18n/meta.json holds the rest.
const LOCALES = JSON.parse(readFileSync(new URL("../i18n/meta.json", import.meta.url), "utf8"));

const ENGLISH = {
  nav: ["Home", "Downloads", "Guide", "FAQ", "Tools", "Architecture", "Community & News", "Donate"],
  sidebar: ["Downloads", "Guide", "Installation", "FAQ", "Tools", "Architecture"],
};

// `prefix` is "" for English and "/it", "/ar", ... for translated locales.
function navItems(prefix, labels) {
  const pages = ["", "downloads", "guide", "faq", "tools", "architecture", "community", "donate"];
  return pages.map((page, i) => ({ text: labels[i], link: `${prefix}/${page}` }));
}

function sidebarItems(prefix, labels) {
  const pages = ["downloads", "guide", "install", "faq", "tools", "architecture"];
  return pages.map((page, i) => ({ text: labels[i], link: `${prefix}/${page}` }));
}

function localeConfig(code, locale) {
  const prefix = `/${code}`;
  return {
    label: locale.label,
    lang: locale.lang,
    ...(locale.dir && { dir: locale.dir }),
    link: `${prefix}/`,
    themeConfig: {
      nav: navItems(prefix, locale.nav),
      sidebar: sidebarItems(prefix, locale.side),
      outline: { label: locale.outline },
      returnToTopLabel: locale.ret,
      sidebarMenuLabel: locale.sbmenu,
      darkModeSwitchLabel: locale.dark,
      langMenuLabel: locale.langm,
      docFooter: { prev: locale.prev, next: locale.next },
      editLink: { pattern: EDIT_PATTERN, text: locale.edit },
    },
  };
}

function localeSearchTranslations(locale) {
  return {
    translations: {
      button: { buttonText: locale.search.button, buttonAriaLabel: locale.search.aria },
      modal: {
        noResultsText: locale.search.none,
        resetButtonTitle: locale.search.reset,
        backButtonTitle: locale.search.back,
      },
    },
  };
}

const seo = createSeo({
  siteUrl: SITE_URL,
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  locales: LOCALES,
});

// https://vitepress.dev/reference/site-config
export default defineConfig({
  base: BASE,

  // Pages live in src/content/<language>/. English is served from the site
  // root, every other language under its own prefix (/it/, /ar/, ...).
  srcDir: "content",
  rewrites: { "en/:page*": ":page*" },
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  head: [
    // The official favicon, as served by blackarch.org/images/favicon.ico.
    ["link", { rel: "icon", type: "image/x-icon", href: `${BASE}favicon.ico` }],
    ["meta", { name: "theme-color", content: "#0a0a0b" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: SITE_TITLE }],
    ["meta", { property: "og:image", content: `${SITE_URL}og.jpg` }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
    ["meta", { name: "twitter:image", content: `${SITE_URL}og.jpg` }],
  ],
  appearance: "dark",
  // /tools instead of /tools.html (GitHub Pages serves both).
  cleanUrls: true,
  lastUpdated: true,
  markdown: { image: { lazyLoading: true } },

  // Sitemap, robots.txt, canonical addresses, hreflang and link previews: see seo.mjs.
  sitemap: seo.sitemap,
  transformPageData: seo.transformPageData,
  buildEnd: ({ outDir }) => writeFileSync(join(outDir, "robots.txt"), seo.robots),

  vite: {
    // `@/components/...` resolves from any page, including per-language ones.
    resolve: { alias: { "@": new URL("../", import.meta.url).pathname } },
  },

  locales: {
    root: {
      label: "English",
      lang: "en",
      themeConfig: {
        nav: navItems("", ENGLISH.nav),
        sidebar: sidebarItems("", ENGLISH.sidebar),
      },
    },
    ...Object.fromEntries(
      Object.entries(LOCALES).map(([code, locale]) => [code, localeConfig(code, locale)]),
    ),
  },

  // https://vitepress.dev/reference/default-theme-config
  themeConfig: {
    editLink: { pattern: EDIT_PATTERN, text: "Edit this page on GitHub" },
    search: {
      provider: "local",
      options: {
        locales: Object.fromEntries(
          Object.entries(LOCALES).map(([code, locale]) => [code, localeSearchTranslations(locale)]),
        ),
      },
    },
    socialLinks: [
      { icon: "github", link: "https://github.com/BlackArch" },
      { icon: "x", link: "https://x.com/BlackArchLinux" },
      { icon: matrixIcon, link: "https://matrix.to/#/#BlackArch:matrix.org" },
    ],
  },
});
