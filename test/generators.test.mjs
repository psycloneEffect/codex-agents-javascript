import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { project, runSkill } from './helpers.mjs';

const CART = `/**
 * @param {number} price
 * @param {number} rate
 * @returns {number}
 */
export function discount(price, rate) {
  if (price < 0) throw new RangeError('price');
  return price * rate;
}
function inner(a) { return a; }
export { inner as outer };
`;

describe('test-gen', () => {
  it('picks the framework from package.json and imports by public name', (t) => {
    const cwd = project(t, { 'package.json': { devDependencies: { jest: '^30.0.0' } }, 'cart.js': CART });
    const { stdout, status } = runSkill('test-gen/test-gen', ['cart.js'], cwd);
    assert.equal(status, 0);
    assert.doesNotMatch(stdout, /vitest/);
    assert.match(stdout, /outer as inner/);
    assert.match(stdout, /toThrow\(RangeError\)/);
  });

  it('does not let an unfilled skeleton pass', (t) => {
    const cwd = project(t, { 'package.json': { type: 'module' }, 'cart.js': CART });
    const { stdout } = runSkill('test-gen/test-gen', ['cart.js', '--framework', 'node'], cwd);
    writeFileSync(join(cwd, 'cart.test.js'), stdout);
    // Keep the child from inheriting the reporting format of the parent node --test.
    const { NODE_TEST_CONTEXT: _, ...env } = process.env;
    const run = spawnSync(process.execPath, ['--test', 'cart.test.js'], { cwd, env, encoding: 'utf8' });
    assert.notEqual(run.status, 0);
    assert.match(run.stdout + run.stderr, /Not filled in/);
    assert.doesNotMatch(run.stdout + run.stderr, /SyntaxError/);
  });
});

describe('edge-case-finder', () => {
  it('lists boundary values that match the parameter types', (t) => {
    const cwd = project(t, { 'cart.js': CART });
    const { stdout } = runSkill('edge-case-finder/edge-case-finder', ['cart.js', 'discount'], cwd);
    assert.match(stdout, /NaN/);
    assert.doesNotMatch(stdout, /inner/);
  });
});

describe('doc-gen', () => {
  it('covers only public functions without JSDoc', (t) => {
    const cwd = project(t, { 'a.js': `${CART}export const add = (a, b = 1) => a + b;\n` });
    const { stdout } = runSkill('doc-gen/doc-gen', ['.'], cwd);
    assert.match(stdout, /`add`/);
    assert.doesNotMatch(stdout, /`discount`/);
  });
});

describe('api-doc', () => {
  it('converts Express paths and prefixes to OpenAPI', (t) => {
    const cwd = project(t, {
      'server.js': "import express from 'express';\nconst app = express();\nconst router = express.Router();\nrouter.get('/users/:id', show);\napp.use('/api', router);\n",
    });
    const { stdout } = runSkill('api-doc/api-doc', ['server.js'], cwd);
    const spec = JSON.parse(stdout);
    assert.equal(spec.openapi, '3.1.0');
    assert.equal(spec.paths['/api/users/{id}'].get.parameters[0].name, 'id');
  });
});

describe('task-breakdown', () => {
  const leaf = (id, extra = {}) => ({ id, title: id, estimate_h: 4, acceptance: ['It works'], ...extra });

  it('sorts tasks by dependency', (t) => {
    const cwd = project(t, { 'tasks.json': { id: 'E', title: 'E', children: [leaf('T2', { depends_on: ['T1'] }), leaf('T1')] } });
    const { stdout, status } = runSkill('task-breakdown/task-breakdown', ['tasks.json'], cwd);
    assert.equal(status, 0);
    assert.match(stdout, /T1 → T2/);
  });

  it('rejects circular dependencies with exit code 1', (t) => {
    const cwd = project(t, {
      'tasks.json': { id: 'E', title: 'E', children: [leaf('T1', { depends_on: ['T2'] }), leaf('T2', { depends_on: ['T1'] })] },
    });
    assert.equal(runSkill('task-breakdown/task-breakdown', ['tasks.json'], cwd).status, 1);
  });
});
