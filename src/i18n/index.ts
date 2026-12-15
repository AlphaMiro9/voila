// Every text of the site in every language the app has. `app.json` is what the app itself says (tools/texts.py),
// `page.json` the few sentences only this site needs.
import app from "./app.json";
import page from "./page.json";

export type Code = keyof typeof app;
type Page = (typeof page)["en"];
export type Copy = Omit<(typeof app)["en"], "speak" | "write"> & Page & {
  code: Code;
  /** For the lang attribute. */
  tag: string;
  dir: "ltr" | "rtl";
  /** Written in Latin letters, which the site's own font has. Vietnamese needs more of them. */
  latin: boolean;
  speak: string;
  write: string;
};

const RTL = new Set(["ar", "fa", "he", "ur"]);
const LATIN = new Set("af az bs cs da de en es et fi fr hr hu id is it lt lv ms nl no pl pt ro sk sl sq sv tr uz".split(" "));
const TAG: Record<string, string> = { zh: "zh-Hans", yue: "yue-Hant" };
export const tagOf = (code: string) => TAG[code] ?? code;

export const codes = Object.keys(app) as Code[];
export const copy = Object.fromEntries(
  codes.map((code) => [
    code,
    { ...app[code], ...((page as unknown as Record<string, Page>)[code] ?? page.en), code, tag: tagOf(code), dir: RTL.has(code) ? "rtl" : "ltr", latin: LATIN.has(code) },
  ]),
) as unknown as Record<Code, Copy>;

/** "The *phone*" marks the word the phone writes, it is set heavy. */
export const marked = (text: string) => text.split("*");

/** The name of a language in that language, as its speakers look for it. */
export function ownName(code: string): string {
  const special: Record<string, string> = { ckb: "کوردیی ناوەندی", kmr: "Kurdî (Kurmancî)", zh: "简体中文", yue: "粵語", tk: "Türkmençe", ba: "Башҡортса", tt: "Татарча" };
  const tag = tagOf(code);
  const name = special[code] ?? new Intl.DisplayNames([tag], { type: "language" }).of(tag)!;
  return name[0].toLocaleUpperCase(tag) + name.slice(1);
}

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
export const home = (code: string) => (code === "en" ? `${base}/` : `${base}/${code}/`);
export const privacy = (code: string) => (code === "de" ? `${base}/de/datenschutz/` : `${home(code)}privacy/`);

/** For search results: the name and what it is, in the words people look for, e.g. "The free voice keyboard for Android"
 *  (the first sentence of the page, unless `search` says it better). */
export function searchTitle(t: Copy): string {
  const first = /^(th|lo)$/.test(t.code) ? t.lead.split(/(?<=Android) /)[0] : t.lead.split(/(?:[.](?=\s)|[。।۔։။។])/)[0];
  return `Voilà Speech: ${t.search ?? first}`;
}
export const searchText = (t: Copy) => [t.lead, t.private.body, t.languages.title].join(" ");
