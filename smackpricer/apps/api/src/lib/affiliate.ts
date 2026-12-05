/** Outbound URL affiliate wrapper (Amazon / Sovrn Commerce / Skimlinks fallback). */

export function wrapAffiliateUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl;

  if (/amazon\.com/i.test(rawUrl)) {
    const tag = process.env.AMAZON_TAG;
    if (!tag) return rawUrl;
    try {
      const parsed = new URL(rawUrl);
      if (!parsed.searchParams.has('tag')) {
        parsed.searchParams.set('tag', tag);
      }
      return parsed.toString();
    } catch {
      return rawUrl;
    }
  }

  const sovrnKey = process.env.SOVRN_API_KEY;
  if (sovrnKey) {
    const params = new URLSearchParams({ key: sovrnKey, u: rawUrl });
    return `https://redirect.viglink.com?${params.toString()}`;
  }

  return rawUrl;
}
