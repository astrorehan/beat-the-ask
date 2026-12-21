import assert from 'node:assert/strict';
import axe from 'axe-core';

// Use the same rules for the standard tour and for views that need a completed
// two-player sale. Keep inconclusive results separate from failures.
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
export function screenReview(page, t) {
  const failures = [],
    manual = new Set();
  let views = 0;
  async function check(name) {
    if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(axe.source);
    const findings = await page.evaluate(async (tags) => {
      const result = await axe.run(document, {
        runOnly: { type: 'tag', values: tags },
        resultTypes: ['violations', 'incomplete'],
      });
      const summarize = (rule) => ({
        id: rule.id,
        nodes: rule.nodes.map((n) => ({ where: n.target, why: n.failureSummary })),
      });
      return {
        issues: result.violations.map(summarize),
        manual: result.incomplete.map(summarize),
      };
    }, tags);
    for (const item of findings.issues) failures.push({ name, ...item });
    for (const item of findings.manual) {
      manual.add(item.id);
      if (process.env.BTA_A11Y_DETAILS) t.diagnostic(JSON.stringify({ name, ...item }));
    }
    views++;
  }
  function finish() {
    t.diagnostic(
      views +
        (views === 1 ? ' view' : ' views') +
        (manual.size ? '. Still require manual review · ' + [...manual].join(', ') : '.'),
    );
    assert.deepEqual(failures, []);
  }
  return { check, finish };
}
