import de from "./de.json";
import en from "./en.json";

export type Copy = typeof de;
export const copy: Record<"de" | "en", Copy> = { de, en: en as Copy };
