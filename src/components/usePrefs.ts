"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SLUG, DEMO_CUSTOMERS, type Lang } from "@/lib/constants";

const LANG_KEY = "washup.lang";
const SLUG_KEY = "washup.customer";
export const THEME_KEY = "washup.theme";

export type Theme = "light" | "dark";

const SLUGS = new Set<string>(DEMO_CUSTOMERS.map((item) => item.slug));

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#071525" : "#0B4F9C");
}

export function usePrefs() {
  const [lang, setLangState] = useState<Lang>("en");
  const [slug, setSlugState] = useState(DEFAULT_SLUG);
  const [theme, setThemeState] = useState<Theme>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedLang = localStorage.getItem(LANG_KEY);
    const storedSlug = localStorage.getItem(SLUG_KEY);
    const storedTheme = localStorage.getItem(THEME_KEY);
    if (storedLang === "es" || storedLang === "en") setLangState(storedLang);
    if (storedSlug && SLUGS.has(storedSlug)) setSlugState(storedSlug);
    if (storedTheme === "dark" || storedTheme === "light") setThemeState(storedTheme);
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) document.documentElement.lang = lang;
  }, [lang, ready]);

  useEffect(() => {
    if (ready) applyTheme(theme);
  }, [theme, ready]);

  const setLang = useCallback((value: Lang) => {
    setLangState(value);
    localStorage.setItem(LANG_KEY, value);
  }, []);

  const setSlug = useCallback((value: string) => {
    setSlugState(value);
    localStorage.setItem(SLUG_KEY, value);
  }, []);

  const setTheme = useCallback((value: Theme) => {
    setThemeState(value);
    localStorage.setItem(THEME_KEY, value);
    applyTheme(value);
  }, []);

  return { lang, setLang, slug, setSlug, theme, setTheme, ready };
}
