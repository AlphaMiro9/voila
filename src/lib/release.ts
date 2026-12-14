// The newest finished release of the app, asked for while building. If GitHub does not answer, the last known one
// (src/data/release.json) is used: its link keeps working.
import known from "../data/release.json";

export interface Release {
  version: string;
  url: string;
  bytes: number;
}

export const LATEST = "https://api.github.com/repos/AlphaMiro9/Voila-Speech/releases/latest";

export function readRelease(json: any): Release | null {
  const version = /^v(\d+\.\d+\.\d+)$/.exec(json?.tag_name ?? "")?.[1];
  const apk = json?.assets?.find((a: any) => a.name === `VoilaSpeech-${version}.apk` && a.state === "uploaded");
  if (!version || !apk || json.draft || json.prerelease) return null;
  return {
    version,
    url: `https://github.com/AlphaMiro9/Voila-Speech/releases/download/v${version}/VoilaSpeech-${version}.apk`,
    bytes: apk.size,
  };
}

let asked: Promise<Release> | undefined;
export const latestRelease = () =>
  (asked ??= fetch(LATEST, { signal: AbortSignal.timeout(8000) })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => readRelease(j) ?? known)
    .catch(() => known));

export const megabytes = (bytes: number, lang: string) =>
  (bytes / 1e6).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
