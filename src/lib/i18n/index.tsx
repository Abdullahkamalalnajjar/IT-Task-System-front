"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError } from "../api";
import type { Lang } from "../types";
import { ar } from "./ar";
import { en, type Dictionary } from "./en";

const dictionaries: Record<Lang, Dictionary> = { en, ar };
const storageKey = "its.lang";

type Vars = Record<string, string | number>;

interface I18n {
  lang: Lang;
  dir: "ltr" | "rtl";
  /** Looks up a dotted key such as "work.addTask" and fills {placeholders}. */
  t: (key: string, vars?: Vars) => string;
  /** The message to show for a failed request: the translation of its error code when there is one. */
  errorText: (error: unknown) => string;
  setLang: (lang: Lang) => void;
}

const I18nContext = createContext<I18n | null>(null);

function lookup(dictionary: Dictionary, key: string): string | undefined {
  let node: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // The boot script in the root layout has already put the saved language on <html>.
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const current = document.documentElement.lang === "ar" ? "ar" : "en";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing once from the DOM after hydration
    setLangState(current);
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Private mode: the choice simply lasts for this visit.
    }
  }, []);

  const value = useMemo<I18n>(() => {
    const t = (key: string, vars?: Vars) => {
      const template = lookup(dictionaries[lang], key) ?? lookup(en, key) ?? key;
      return vars ? template.replace(/\{(\w+)\}/g, (match, name) => String(vars[name] ?? match)) : template;
    };

    const errorText = (error: unknown) => {
      if (error instanceof ApiError) {
        for (const item of error.errors) {
          const known = lookup(dictionaries[lang], `errors.${item.code}`);
          if (known) return known;
        }
        // Unknown code: the server's own (English) description is still better than nothing.
        return error.errors[0]?.description ?? t("common.error");
      }
      return t("common.error");
    };

    return { lang, dir: lang === "ar" ? "rtl" : "ltr", t, errorText, setLang };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
