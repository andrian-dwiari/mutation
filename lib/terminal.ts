import { Ruangan } from "./types";

const TERMINAL_KEY = "stm_terminal_ruangan";

/** The room a physical scanner terminal is assigned to. This is
 * device-specific (each terminal sits in one room), so it is stored in
 * localStorage on that device rather than in the shared database. */
export function getTerminalRuangan(): Ruangan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TERMINAL_KEY);
    return raw ? (JSON.parse(raw) as Ruangan) : null;
  } catch {
    return null;
  }
}

export function setTerminalRuangan(ruangan: Ruangan): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TERMINAL_KEY, JSON.stringify(ruangan));
}

export function clearTerminalRuangan(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TERMINAL_KEY);
}
