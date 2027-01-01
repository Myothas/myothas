// Reads a year of contributions, day by day, from GitHub's API.
//
// Asked for a whole year at once, GitHub gives up on an account this busy, and
// the graph on the profile page leaves contributions out: it showed 836 for a day
// with 1,029 pull requests. Asked for two weeks at a time, the API counts them all.

const PIECE = 14;
const DAY = 86_400_000;
const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) { contributionsCollection(from: $from, to: $to) {
    contributionCalendar { weeks { contributionDays { date contributionCount } } }
  } }
}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const day = (time) => new Date(time).toISOString().slice(0, 10);

// the same days GitHub's graph shows: from a Sunday 52 weeks back until today
export function yearOfDays(now = Date.now()) {
  const today = Date.parse(day(now));
  const first = today - (new Date(today).getUTCDay() + 52 * 7) * DAY;
  return Array.from({ length: (today - first) / DAY + 1 }, (_, i) => day(first + i * DAY));
}

async function readPiece(login, token, dates, { attempts, waitMs }) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "User-Agent": "profile-readme" },
        body: JSON.stringify({ query: QUERY, variables: { login, from: `${dates[0]}T00:00:00Z`, to: `${dates.at(-1)}T23:59:59Z` } }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { data, errors } = await res.json();
      if (errors?.length) throw new Error(errors[0].message);
      const counts = new Map(
        data.user.contributionsCollection.contributionCalendar.weeks.flatMap((week) => week.contributionDays.map((d) => [d.date, d.contributionCount])),
      );
      return dates.map((date) => {
        if (!Number.isInteger(counts.get(date))) throw new Error(`no count for ${date}`);
        return { date, count: counts.get(date) };
      });
    } catch (error) {
      console.log(`${dates[0]}, attempt ${i}/${attempts}: ${error.message}`);
      if (i >= attempts) throw error;
      await sleep(waitMs * i);
    }
  }
}

export async function fetchCalendar(login, token, { attempts = 5, waitMs = 3000, now } = {}) {
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  const dates = yearOfDays(now);
  const pieces = [];
  for (let i = 0; i < dates.length; i += PIECE) pieces.push(dates.slice(i, i + PIECE));
  const answers = new Array(pieces.length);
  let next = 0;
  const worker = async () => {
    while (next < pieces.length) {
      const i = next++;
      answers[i] = await readPiece(login, token, pieces[i], { attempts, waitMs });
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return answers.flat();
}
