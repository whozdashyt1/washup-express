"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SLUG, DEMO_CUSTOMERS, type Lang } from "@/lib/constants";

const LANG_KEY = "washup.lang";
const SLUG_KEY = "washup.customer";

const SLUGS = new Set<string>(DEMO_CUSTOMERS.map((item) => item.slug));

export function usePrefs() {
  const [lang, setLangState] = useState<Lang>("en");
  const [slug, setSlugState] = useState(DEFAULT_SLUG);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedLang = localStorage.getItem(LANG_KEY);
    const storedSlug = localStorage.getItem(SLUG_KEY);
    if (storedLang === "es" || storedLang === "en") setLangState(storedLang);
    if (storedSlug && SLUGS.has(storedSlug)) setSlugState(storedSlug);
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) document.documentElement.lang = lang;
  }, [lang, ready]);

  const setLang = useCallback((value: Lang) => {
    setLangState(value);
    localStorage.setItem(LANG_KEY, value);
  }, []);

  const setSlug = useCallback((value: string) => {
    setSlugState(value);
    localStorage.setItem(SLUG_KEY, value);
  }, []);

  return { lang, setLang, slug, setSlug, ready };
}
