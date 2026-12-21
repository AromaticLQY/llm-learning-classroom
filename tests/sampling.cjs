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
