// Reads the public contribution calendar.
//
// GitHub's GraphQL API times out on this account's calendar, so this reads the
// HTML the profile page itself uses. That page also answers 503/504 now and
// then, so it is retried, and the caller can fall back to the last good copy.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function parseCalendar(html) {
  const counts = new Map();
  for (const m of html.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>\s*([\d,]+|No) contribution/g))
    counts.set(m[1], m[2] === "No" ? 0 : Number(m[2].replaceAll(",", "")));

  const days = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = tag.match(/data-date="([^"]+)"/)[1];
    const id = tag.match(/id="([^"]+)"/)?.[1];
    if (!counts.has(id)) throw new Error(`no contribution count for ${date}: the page markup has changed`);
    days.push({ date, count: counts.get(id) });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  if (days.length < 300) throw new Error(`only ${days.length} days found: the page markup has changed`);
  return days;
}

export async function fetchCalendar(login, { attempts = 8, waitMs = 5000 } = {}) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(`https://github.com/users/${encodeURIComponent(login)}/contributions`, {
        headers: { "User-Agent": "profile-readme" },
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseCalendar(await res.text());
    } catch (error) {
      last = error;
      console.log(`calendar attempt ${i}/${attempts}: ${error.message}`);
      if (i < attempts) await sleep(waitMs * i);
    }
  }
  throw last;
}
