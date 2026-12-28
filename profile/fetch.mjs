// Reads public GitHub data for the profile cards and saves it to profile/data/github.json.
// With no GITHUB_TOKEN it prints a message and exits without an error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN set, so no GitHub data was fetched. The cards will show sample data.');
  process.exit(0);
}
if (!cfg.username || cfg.username === 'YOUR-USERNAME') {
  console.log('Set "username" in profile/config.json first. Skipping fetch.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
    repositories(ownerAffiliations: OWNER, isFork: false, first: 100, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
      }
    }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
  body: JSON.stringify({ query, variables: { login: cfg.username } })
});
if (!res.ok) {
  console.log(`GitHub answered ${res.status}. Keeping any earlier data.`);
  process.exit(0);
}
const body = await res.json();
if (body.errors || !body.data || !body.data.user) {
  console.log('GitHub returned no user data:', JSON.stringify(body.errors || body).slice(0, 300));
  process.exit(0);
}
const u = body.data.user;
const cc = u.contributionsCollection;
const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const langs = {};
let stars = 0;
for (const r of u.repositories.nodes) {
  stars += r.stargazerCount;
  for (const e of r.languages.edges) langs[e.node.name] = (langs[e.node.name] || 0) + e.size;
}
const out = {
  sample: false,
  login: cfg.username,
  fetchedAt: new Date().toISOString(),
  followers: u.followers.totalCount,
  totals: {
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    stars,
    repos: u.repositories.totalCount
  },
  contributions: cc.contributionCalendar.totalContributions,
  calendar: days.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday })),
  languages: Object.entries(langs).map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size)
};
fs.mkdirSync(path.join(here, 'data'), { recursive: true });
fs.writeFileSync(path.join(here, 'data', 'github.json'), JSON.stringify(out));
console.log(`Saved data for ${cfg.username}: ${days.length} days, ${out.languages.length} languages.`);
