import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_PATH = path.join(DATA_DIR, "github.json");

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const QUERY = `
query ProfileData($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  if (!days.length) {
    return {
      total: 0,
      rangeStart: null,
      rangeEnd: null,
      current: { count: 0, start: null, end: null },
      longest: { count: 0, start: null, end: null, dates: [] },
    };
  }

  let bestRun = [];
  let curRun = [];

  for (const d of days) {
    if (d.count > 0) {
      curRun.push(d.date);
      if (curRun.length > bestRun.length) {
        bestRun = [...curRun];
      }
    } else {
      curRun = [];
    }
  }

  // Current streak: count backwards from today, allowing today to still be 0 if yesterday > 0
  let endIdx = days.length - 1;
  if (days[endIdx].count === 0 && endIdx > 0 && days[endIdx - 1].count > 0) {
    endIdx -= 1;
  }

  const currentDates = [];
  for (let i = endIdx; i >= 0; i -= 1) {
    if (days[i].count > 0) {
      currentDates.unshift(days[i].date);
    } else {
      break;
    }
  }

  return {
    total: days.reduce((sum, d) => sum + d.count, 0),
    rangeStart: days[0].date,
    rangeEnd: days[days.length - 1].date,
    current: {
      count: currentDates.length,
      start: currentDates[0] ?? null,
      end: currentDates[currentDates.length - 1] ?? null,
    },
    longest: {
      count: bestRun.length,
      start: bestRun[0] ?? null,
      end: bestRun[bestRun.length - 1] ?? null,
      dates: bestRun,
    },
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log(
      "GITHUB_TOKEN is not set — skipping GitHub GraphQL fetch. Render will use clearly labeled sample data."
    );
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const login = config.username;

  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${login}-profile-cards`,
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { login },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL error ${response.status}: ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(
      `GitHub GraphQL errors: ${payload.errors.map((e) => e.message).join("; ")}`
    );
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const repoNodes = user.repositories?.nodes ?? [];
  const stars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount ?? 0), 0);

  const langBytes = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      langBytes.set(name, (langBytes.get(name) ?? 0) + (edge.size ?? 0));
    }
  }

  const totalLangBytes = [...langBytes.values()].reduce((a, b) => a + b, 0);
  const languages = [...langBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      share: totalLangBytes > 0 ? bytes / totalLangBytes : 0,
    }));

  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.map((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVEL_MAP[day.contributionLevel] ?? 0,
    }))
  );
  const flatDays = weeks.flat();
  const streak = computeStreaks(flatDays);
  streak.total = calendar.totalContributions;

  const commits =
    (user.contributionsCollection.totalCommitContributions ?? 0) +
    (user.contributionsCollection.restrictedContributionsCount ?? 0);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits,
      prs: user.pullRequests?.totalCount ?? 0,
      issues: user.issues?.totalCount ?? 0,
      stars,
      repos: user.repositories?.totalCount ?? 0,
      followers: user.followers?.totalCount ?? 0,
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks,
    },
    streak,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(
    `Fetched GitHub data for ${login} (${output.stats.commits} commits, ${output.stats.repos} repos, ${output.calendar.totalContributions} contributions) -> ${path.relative(ROOT, OUTPUT_PATH)}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
