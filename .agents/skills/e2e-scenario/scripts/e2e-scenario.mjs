/** e2e-scenario helper script: generates a Gherkin or Playwright skeleton from a user story. */
import { readFileSync } from 'node:fs';
import { CliError, oneOf, readText, runCli } from '../../_shared/cli.mjs';

const VERSION = '1.0.0';
const STORY_FORMAT = /^As (?<article>an?|the) (?<role>.+?), I want (?<goal>.+?)(?:,? so that (?<benefit>.+?))?\.?$/i;
/** If an acceptance criterion is itself an error case, don't derive a separate error scenario from it */
const NEGATIVE_HINT = /\b(?:invalid|error|fail(?:s|ed|ure)?|without|cannot|can't|unauthori[sz]ed|forbidden|no (?:matching|data|results?))\b/i;

function parseStory(text) {
  const [first, ...rest] = text.split('\n').map((line) => line.trim()).filter(Boolean);
  if (!first) throw new CliError('The story is empty');
  const groups = STORY_FORMAT.exec(first)?.groups;
  if (!groups) throw new CliError("Can't parse the story. Use the form 'As a ..., I want ..., so that ...'");
  return {
    role: `${groups.article.toLowerCase()} ${groups.role}`,
    goal: groups.goal,
    title: groups.goal.replace(/^to /i, '').replace(/^./, (c) => c.toUpperCase()),
    benefit: (groups.benefit ?? '').trim(),
    criteria: rest.map((line) => line.replace(/^(?:[-*]|\d+[.)])\s*/, '')),
  };
}

function buildScenarios({ role, goal, criteria }) {
  return (criteria.length > 0 ? criteria : [goal]).flatMap((criterion) => {
    const scenarios = [{
      title: criterion, tag: 'happy',
      given: [`I am signed in as ${role}`, 'TODO: preconditions and test data'],
      when: [`TODO: the action that satisfies "${criterion}"`],
      then: [criterion, 'TODO: the exact result shown on screen'],
    }];
    if (!NEGATIVE_HINT.test(criterion)) {
      scenarios.push({
        title: `${criterion} (invalid input or no permission)`, tag: 'negative',
        given: ['TODO: a user without permission, or invalid input'],
        when: [`TODO: attempt the action for "${criterion}"`],
        then: ['an error message is shown', 'no data is changed'],
      });
    }
    return scenarios;
  });
}

const RENDERERS = {
  gherkin: ({ role, goal, title, benefit }, scenarios) => [
    `Feature: ${title}`,
    `  As ${role}, I want ${goal}`,
    ...(benefit ? [`  so that ${benefit}`] : []),
    ...scenarios.flatMap((scenario) => [
      '', `  @${scenario.tag}`, `  Scenario: ${scenario.title}`,
      ...[['Given', scenario.given], ['When', scenario.when], ['Then', scenario.then]]
        .flatMap(([keyword, steps]) => steps.map((text, i) => `    ${i === 0 ? keyword : 'And'} ${text}`)),
    ]),
  ].join('\n'),
  // Use fixme, so that an empty test is never counted as a pass
  playwright: ({ title }, scenarios) => [
    "import { expect, test } from '@playwright/test';",
    '',
    `test.describe(${JSON.stringify(title)}, () => {`,
    scenarios.map((scenario) => [
      `  test.fixme(${JSON.stringify(scenario.title)}, { tag: '@${scenario.tag}' }, async ({ page }) => {`,
      ...scenario.given.map((text) => `    // Given: ${text}`),
      "    await page.goto('/');",
      ...scenario.when.map((text) => `    // When: ${text}`),
      ...scenario.then.map((text) => `    // Then: ${text}`),
      "    await expect(page.getByRole('heading')).toHaveText('TODO');",
      '  });',
    ].join('\n')).join('\n\n'),
    '});',
  ].join('\n'),
};

runCli(
  {
    description: 'Generates an E2E scenario skeleton from a user story and its acceptance criteria.',
    usage: 'e2e-scenario.mjs <story file | -> [--format gherkin|playwright]',
    version: VERSION,
    options: { format: { type: 'string', default: 'gherkin' } },
    minPositionals: 1,
    maxPositionals: 1,
  },
  ({ values, positionals: [file] }) => {
    const render = RENDERERS[oneOf('format', values.format, Object.keys(RENDERERS))];
    const story = parseStory(file === '-' ? readFileSync(0, 'utf8') : readText(file));
    console.log(render(story, buildScenarios(story)));
  },
);
