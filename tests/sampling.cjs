const test = require("node:test");
const assert = require("node:assert/strict");
const { sample, probabilities } = require("../docs/lab.js");
test("temperature zero breaks ties in input order", () => {
  assert.deepEqual(probabilities([3, 3, 1], 0, 1), [1, 0, 0]);
});
test("top-p keeps the shortest qualifying prefix", () => {
  assert.deepEqual(probabilities([0, 0, 0, 0], 1, 0.5), [0.5, 0.5, 0, 0]);
});
test("higher temperature reduces the highest probability", () => {
  const scores = [2.4, 2, 1.2, 0.3];
  assert.ok(probabilities(scores, 0.4, 1)[0] > probabilities(scores, 1, 1)[0]);
});
test("total probability and counts are conserved across all slider settings", () => {
  for (let temp = 0; temp <= 40; temp++)
    for (let p = 1; p <= 20; p++) {
      const ps = probabilities([2.4, 2, 1.2, 0.3], temp / 20, p / 20);
      assert.ok(Math.abs(ps.reduce((a, b) => a + b) - 1) < 1e-10);
      const hits = sample(ps, 100);
      assert.equal(
        hits.reduce((a, b) => a + b),
        100,
      );
      ps.forEach((v, i) => {
        if (!v) assert.equal(hits[i], 0);
      });
    }
});
test("same seed reproduces the run and a new seed changes it", () => {
  const ps = [0.3, 0.7];
  assert.deepEqual(sample(ps, 1000), sample(ps, 1000, 42));
  assert.notDeepEqual(sample(ps, 1000), sample(ps, 1000, 43));
});

test("total variation is zero for identical runs and one for disjoint support", () => {
  const { distance } = require("../docs/lab.js");
  assert.equal(distance([1, 0], [0, 1]), 1);
  assert.equal(distance([0.4, 0.6], [0.4, 0.6]), 0);
  assert.equal(distance([0.5, 0.5], [0.25, 0.75]), 0.25);
});

const { cases, run, grade, report } = require("../docs/challenge.js");
test("each challenge changes one input and preserves 20 draws", () => {
  for (const c of cases) {
    const a = run(c, c.from),
      b = run(c, c.to);
    assert.deepEqual(
      ["temperature", "top_p", "seed", "n"].filter((k) => a[k] !== b[k]),
      [c.change],
    );
    for (const x of [a, b]) {
      assert.equal(
        x.counts.reduce((a, b) => a + b),
        20,
      );
      assert.ok(Math.abs(x.probabilities.reduce((a, b) => a + b) - 1) < 1e-10);
    }
  }
});
test("the answer key matches the observable mechanism, including identical zero counts", () => {
  const [warm, draw, cut, filter, tie, missing] = cases.map((c) => [
    run(c, c.from),
    run(c, c.to),
  ]);
  assert.ok(warm[1].probabilities[0] < warm[0].probabilities[0]);
  assert.deepEqual(draw[0].probabilities, draw[1].probabilities);
  assert.equal(draw[1].counts[3], 0);
  assert.equal(cut[1].probabilities.filter(Boolean).length, 2);
  assert.equal(filter[1].counts[1], 0);
  assert.equal(missing[1].counts[1], 0);
  assert.equal(filter[1].probabilities[1], 0);
  assert.ok(missing[1].probabilities[1] > 0);
  assert.equal(tie[1].probabilities[0], tie[1].probabilities[1]);
  assert.ok(tie[1].probabilities[0] > tie[0].probabilities[0]);
  assert.deepEqual(
    cases.map((c) => c.key),
    [1, 0, 0, 1, 1, 0],
  );
});
test("all 64 response patterns give separate guided and transfer results", () => {
  for (let k = 0; k < 64; k++) {
    const rows = cases.map((c, i) => grade(i, (k >> i) & 1, i % 2 ? 95 : 50));
    const stats = report(rows);
    assert.equal(
      stats.pairedZero.bothCorrect,
      rows[3].correct && rows[5].correct,
    );
    assert.equal(
      stats.guidedCorrect,
      rows.slice(0, 3).filter((x) => x.correct).length,
    );
    assert.equal(
      stats.transferCorrect,
      rows.slice(3).filter((x) => x.correct).length,
    );
    assert.equal(
      stats.confidentMisses,
      rows.filter((x, i) => i % 2 && !x.correct).length,
    );
  }
  assert.throws(() => grade(0, 2, 50));
  assert.throws(() => grade(0, 0, 90));
  assert.throws(() => report([]));
});
