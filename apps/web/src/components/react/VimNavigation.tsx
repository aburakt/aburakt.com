import { useCallback, useEffect, useRef, useState } from "react";
import { otherLocalePath } from "./localePath";

type VimMode = "normal" | "insert";

interface Props {
  locale: string;
}

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable ||
    el.closest('.cm-editor, [data-vim-insert], [role="dialog"]') !== null
  );
}

const GITHUB = "https://github.com/aburakt";
const LEADER_MS = 5000;
const SEQUENCE_MS = 1000;

/** Page sections in order, without the sticky header (it is a data-section too) */
function getSections(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-section]:not([data-section="header"])'));
}

function scrollBelowHeader(el: HTMLElement) {
  const header = document.querySelector("header")?.offsetHeight ?? 0;
  window.scrollBy({ top: el.getBoundingClientRect().top - header, behavior: "smooth" });
}

export default function VimNavigation({ locale }: Props) {
  const [mode, setMode] = useState<VimMode>("normal");
  const [enabled, setEnabled] = useState(true);
  // counter, not a flag: several games can be running on the same page
  const suspended = useRef(0);
  const keyBuffer = useRef("");
  const keyTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const leaderActive = useRef(false);
  const leaderTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Load preferences
  useEffect(() => {
    if (localStorage.getItem("vim-nav-enabled") === "false") setEnabled(false);
  }, []);

  // Allow interactive components to suspend/resume vim navigation
  useEffect(() => {
    const onSuspend = () => {
      suspended.current += 1;
      setMode("insert");
    };
    const onResume = () => {
      suspended.current = Math.max(0, suspended.current - 1);
      if (suspended.current === 0) setMode(isEditable(document.activeElement) ? "insert" : "normal");
    };
    document.addEventListener("vim:suspend", onSuspend);
    document.addEventListener("vim:resume", onResume);
    return () => {
      document.removeEventListener("vim:suspend", onSuspend);
      document.removeEventListener("vim:resume", onResume);
    };
  }, []);

  // Track focus for insert mode
  useEffect(() => {
    function onFocus(e: FocusEvent) {
      if (suspended.current) return;
      if (isEditable(e.target)) setMode("insert");
    }

    function onBlur(e: FocusEvent) {
      if (suspended.current) return;
      // focus moving from one field to another stays in insert mode
      setMode(isEditable(e.relatedTarget) ? "insert" : "normal");
    }

    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
    };
  }, []);

  const closeLeader = useCallback(() => {
    leaderActive.current = false;
    clearTimeout(leaderTimeout.current);
    document.dispatchEvent(new CustomEvent("vim:leader-dismiss"));
  }, []);

  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (!enabled || suspended.current) return;
      // decide from the real focus, not from `mode`: focus events can arrive after the
      // first key, or not at all when the focused element is removed from the page
      if (e.defaultPrevented || isEditable(e.target) || isEditable(document.activeElement)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      setMode("normal");

      const key = e.key;
      if (key === "Escape") {
        keyBuffer.current = "";
        if (leaderActive.current) closeLeader();
        return;
      }
      // Shift, arrows, Enter...: not ours, and Shift must not break a sequence (Space ?)
      if (key.length > 1) return;

      const go = (path: string) => {
        window.location.href = `${locale === "en" ? "/en" : ""}${path}`;
      };
      const open = (name: string) => document.dispatchEvent(new CustomEvent(name));
      const github = () => window.open(GITHUB, "_blank");
      const switchLanguage = () => {
        window.location.href = otherLocalePath(locale);
      };

      if (leaderActive.current) {
        e.preventDefault();
        closeLeader();
        const leaderMap: Record<string, () => void> = {
          " ": () => open("vim:search"),
          v: () => go("/lab/vim"),
          t: () => go("/lab/typing"),
          s: () => open("vim:search"),
          g: github,
          l: switchLanguage,
          "?": () => open("vim:cheatsheet"),
        };
        leaderMap[key]?.();
        return;
      }

      if (key === " ") {
        // a button reached with the keyboard keeps its Space
        if (document.activeElement?.matches("button:focus-visible, summary:focus-visible, [role=button]:focus-visible"))
          return;
        e.preventDefault();
        leaderActive.current = true;
        open("vim:leader");
        leaderTimeout.current = setTimeout(closeLeader, LEADER_MS);
        return;
      }

      const scroll = (direction: 1 | -1) => {
        // a held key restarts the smooth scroll on every repeat and barely moves
        if (e.repeat) window.scrollBy({ top: 60 * direction, behavior: "instant" });
        else window.scrollBy({ top: 100 * direction, behavior: "smooth" });
      };
      const keyMap: Partial<Record<string, () => void>> = {
        "/": () => open("vim:search"),
        ":": () => open("vim:search"),
        "?": () => open("vim:cheatsheet"),
        j: () => scroll(1),
        k: () => scroll(-1),
        G: () => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }),
        H: () => {
          const header = document.querySelector("header")?.offsetHeight ?? 0;
          const first = getSections().find((s) => s.getBoundingClientRect().bottom > header + 40);
          if (first) scrollBelowHeader(first);
        },
        M: () => {
          const sections = getSections();
          sections[Math.floor(sections.length / 2)]?.scrollIntoView({ behavior: "smooth", block: "center" });
        },
        L: () => getSections().at(-1)?.scrollIntoView({ behavior: "smooth", block: "end" }),
      };
      const sequences: Partial<Record<string, () => void>> = {
        gg: () => window.scrollTo({ top: 0, behavior: "smooth" }),
        gi: github,
        gc: () => go("/cv"),
        gp: () => go("/lab"),
        gl: switchLanguage,
      };

      clearTimeout(keyTimeout.current);
      const sequence = sequences[keyBuffer.current + key];
      keyBuffer.current = !sequence && key === "g" ? "g" : "";
      if (sequence ?? keyMap[key]) e.preventDefault();
      if (sequence) sequence();
      else if (keyBuffer.current)
        keyTimeout.current = setTimeout(() => {
          keyBuffer.current = "";
        }, SEQUENCE_MS);
      else keyMap[key]?.();
    },
    [enabled, locale, closeLeader],
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [handleKey]);

  function toggleVimNav() {
    const next = !enabled;
    setEnabled(next);
    if (!next && leaderActive.current) closeLeader();
    localStorage.setItem("vim-nav-enabled", String(next));
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 no-print">
      <button
        type="button"
        onClick={toggleVimNav}
        className="rounded bg-green-950/30 px-2 py-1 font-mono text-xs text-green-400 shadow-lg backdrop-blur transition hover:bg-green-900/30 dark:bg-green-950/30 dark:text-green-400"
        title={
          locale === "en"
            ? `${enabled ? "Disable" : "Enable"} vim navigation`
            : `Vim gezinmeyi ${enabled ? "kapat" : "aç"}`
        }
      >
        {enabled ? (mode === "normal" ? "-- NORMAL --" : "-- INSERT --") : "-- OFF --"}
      </button>
    </div>
  );
}
