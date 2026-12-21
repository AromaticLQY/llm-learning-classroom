// Toy, single-step sampler. Index order breaks ties. No model service is called.
function probabilities(scores, temp, p) {
  const high = Math.max(...scores);
  const raw = scores.map((x) =>
    temp === 0 ? Number(x === high) : Math.exp((x - high) / temp),
  );
  const order = raw.map((v, i) => i).sort((a, b) => raw[b] - raw[a]);
  const target = p * raw.reduce((a, b) => a + b, 0);
  const kept = raw.map(() => 0);
  let total = 0;
  for (const i of order) {
    kept[i] = raw[i];
    total += raw[i];
    if (total >= target || temp === 0) break;
  }
  return kept.map((v) => v / total);
}
function sample(probs, n, seed = 42) {
  const counts = probs.map(() => 0);
  for (let k = 0; k < n; k++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    let u = seed / 4294967296;
    let i = 0;
    while (i < probs.length - 1 && u >= probs[i]) u -= probs[i++];
    counts[i]++;
  }
  return counts;
}
function distance(a, b) {
  return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / 2;
}
if (typeof module !== "undefined")
  module.exports = { probabilities, sample, distance };
if (typeof document !== "undefined") {
  const $ = (s) => document.querySelector(s);
  let baseline = null;
  let zh = navigator.language.startsWith("zh"),
    temp = 1,
    p = 1,
    n = 1000,
    seed = 42,
    scenario = 0,
    answer = null;
  const t = (en, cn) => (zh ? cn : en);
  const scores = [
    [2.4, 2, 1.2, 0.3],
    [4, 1, 0.5, 0],
    [1.5, 1.5, 1, 0.8],
  ];
  const pct = (v) => (100 * v).toFixed(1) + "%";
  const current = () => probabilities(scores[scenario], temp, p);
  function chart() {
    const ps = current(),
      hits = sample(ps, n, seed);
    $("#temperature").textContent = temp.toFixed(2);
    $("#cutoff").textContent = p.toFixed(2);
    const tokens = zh
      ? ["茶", "咖啡", "水", "果汁"]
      : ["tea", "coffee", "water", "juice"];
    $("#results").innerHTML =
      `<h2>${t("What comes next?", "下一个词是什么？")}</h2>
  <div class="panel">${t("At the café I ordered a cup of ____", "我在咖啡馆点了一杯____。")}</div>
  <p><b style="color:#5141bd">■ ${t("Probability", "理论概率")}</b>　<b style="color:#15756e">■ ${t("Observed", "实测频率")}</b></p>
  ${ps
    .map(
      (
        v,
        i,
      ) => `<article><div class="row"><b>${tokens[i]} <small>· ${scores[scenario][i]}</small></b><span>${pct(v)} / ${hits[i]} ÷ ${n}</span></div>
  <div class="track"><div class="bar" style="width:${pct(v)}"></div></div>
  <div class="track"><div class="bar second" style="width:${pct(hits[i] / n)}"></div></div></article>`,
    )
    .join("")}
  <div class="row"><small>${ps.filter((v) => v > 0).length} ${t(ps.filter((v) => v > 0).length === 1 ? "candidate kept" : "candidates kept", "个候选保留")} · seed ${seed}</small>
  <button id="resample">${t("Resample", "再抽一次")}</button></div>`;
    const A = baseline;
    const changed =
      A &&
      [
        scenario !== A.scenario,
        temp !== A.temp,
        p !== A.p,
        n !== A.n,
        seed !== A.seed,
      ].filter(Boolean).length;
    $("#compare").innerHTML =
      `<div class="row"><h2>${t("Compare two runs", "对比两次实验")}</h2><button id="pin">${A ? t("Replace A", "替换 A") : t("Save current run as A", "把当前实验存为 A")}</button></div>` +
      (!A
        ? t(
            "Save a baseline, then change one slider. Predict which word will gain the most.",
            "保存基准，预测哪个词的概率增幅最大，再移动一个滑块。",
          )
        : `<p>A · T ${A.temp} · top-p ${A.p} · n ${A.n} · seed ${A.seed}<br>B · T ${temp} · top-p ${p} · n ${n} · seed ${seed}</p>
    <b>${t("Probability mass moved", "理论概率转移量")} ${pct(distance(A.ps, ps))} · ${t("Observed distance", "实测距离")} ${pct(
      distance(
        A.hits.map((x) => x / A.n),
        hits.map((x) => x / n),
      ),
    )}</b>
    <p>${t("Half the sum of absolute differences across tokens. Zero means identical distributions.", "各词差值取绝对值，相加再除以二。零表示两个分布相同。")}</p>
    ${tokens.map((name, i) => `<div class="row"><b>${name}</b><span>${pct(A.ps[i])} → ${pct(ps[i])}　${ps[i] > A.ps[i] ? "+" : ""}${((ps[i] - A.ps[i]) * 100).toFixed(1)} pp</span></div>`).join("")}
    <p>${changed > 1 ? t("Multiple settings changed. Restore A and vary only one to isolate its effect.", "多个条件发生变化。恢复 A，只改一个条件才能单独观察其作用。") : !changed ? t("Try resampling without moving a slider.", "不动滑块，试试再抽一次。") : seed !== A.seed || n !== A.n ? t("Only sampling changed. The theoretical probabilities stay fixed.", "只有抽样条件变了，理论概率保持不变。") : t("One parameter changed. Both runs use the same random sequence.", "只改变了一个参数。两组使用同一随机数序列。")}</p>
    <button id="restore">${t("Restore A", "恢复 A")}</button> <button id="unpin">${t("Clear A", "清除 A")}</button>`);
    $("#pin").onclick = () => {
      baseline = { ps, hits, temp, p, scenario, seed, n };
      chart();
    };
    if (A) {
      $("#restore").onclick = () => {
        ({ temp, p, scenario, seed, n } = A);
        render();
      };
      $("#unpin").onclick = () => {
        baseline = null;
        chart();
      };
    }
    $("#resample").onclick = () => {
      seed++;
      chart();
    };
  }
  function render() {
    $("#lang").textContent = zh ? "English" : "中文";
    document.documentElement.lang = zh ? "zh-CN" : "en";
    $("#intro").innerHTML =
      `<h1>${t("Why did the answer change?", "为什么答案变了？")}</h1><p>${t("Run a controlled experiment with four invented token scores. Everything runs locally. No API calls.", "用四个虚构词元分数做一次对照实验。全程本地计算，无需调用模型。")}</p>`;
    const slider = (id, title, max, min, v, out) =>
      `<label for="${id}" class="row">${title}<output id="${out}"></output></label><input id="${id}" type="range" min="${min}" max="${max}" step=".05" value="${v}">`;
    $("#controls").innerHTML = `<h2>${t("Experiment settings", "实验参数")}</h2>
  <label>${t("Score pattern", "分数分布")} <select id="set">${[t("Close race", "接近"), t("One favorite", "明显领先"), t("Tie", "并列")].map((name, i) => `<option value="${i}" ${scenario === i ? "selected" : ""}>${name}</option>`).join("")}</select></label><hr style="border:0;margin:18px">
  ${slider("temp", t("Temperature", "温度"), 2, 0, temp, "temperature")}
  ${slider("p", "Top-p", 1, 0.05, p, "cutoff")}
  <label>${t("Draws", "抽样次数")} <select id="n">${[20, 100, 1000, 10000].map((v) => `<option ${v === n ? "selected" : ""}>${v}</option>`).join("")}</select></label>
  <p style="margin-top:18px">${t("Keep top-p at 1. Move temperature to zero, then to 2. Which words gain probability?", "保持 top-p 为 1，把温度从零调到 2。哪些词的概率提高了？")}</p>
  <div class="row"><button id="reset">${t("Reset", "重置")}</button><button class="primary" id="export">${t("Export CSV", "导出 CSV")}</button></div>`;
    $("#temp").oninput = (e) => {
      temp = +e.target.value;
      chart();
    };
    $("#p").oninput = (e) => {
      p = +e.target.value;
      chart();
    };
    $("#n").onchange = (e) => {
      n = +e.target.value;
      chart();
    };
    $("#set").onchange = (e) => {
      scenario = +e.target.value;
      chart();
    };
    $("#reset").onclick = () => {
      scenario = 0;
      temp = p = 1;
      n = 1000;
      seed = 42;
      baseline = null;
      answer = null;
      render();
    };
    $("#export").onclick = () => {
      const ps = current(),
        counts = sample(ps, n, seed);
      const rows = ({ scenario, temp, p, n, seed, ps, hits }, label) =>
        ps.map((v, i) =>
          [
            ["tea", "coffee", "water", "juice"][i],
            scores[scenario][i],
            temp,
            p,
            seed,
            n,
            v,
            hits[i],
            label,
          ].join(","),
        );
      const csv = [
        "token,score,temperature,top_p,seed,n,probability,count,run",
        ...(baseline ? rows(baseline, "A") : []),
        ...rows(
          { scenario, temp, p, n, seed, ps, hits: counts },
          baseline ? "B" : "single",
        ),
      ].join("\n");
      const a = document.createElement("a");
      a.download = "sampling.csv";
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $("#quiz").innerHTML =
      `<h2>${t("Check your reasoning", "检验一下")}</h2>${t("A word appears zero times in 20 draws. Must its probability be zero?", "一个词在二十次抽样中从未出现，它的概率一定为零吗？")}
  <div class="answers"><button id="yes">${t("Yes", "一定")}</button><button id="no">${t("No", "不一定")}</button></div><p role="status"></p>
  <details><summary>${t("How the experiment works", "实验原理")}</summary><p>${t("We apply softmax to scores divided by temperature, keep the smallest ranked prefix reaching top-p, then normalize. At zero temperature this lab takes the first highest score. A fixed seed lets you repeat independent draws from one distribution. Real generation updates context after each token.", "先将分数除以温度并做 softmax，再按概率从大到小保留累计达到 top-p 的最短前缀，重新归一化。温度为零时取第一个最高分。固定种子便于重现单步抽样。实际生成每一步都会更新上下文。")}</p></details>`;
    function show() {
      $("#quiz p").textContent =
        answer === null
          ? ""
          : (answer ? t("Try again. ", "再想想。") : t("Correct. ", "正确。")) +
            t(
              "With a 1% chance, missing all 20 draws has probability 0.99²⁰ ≈ 82%. Change the sample size and compare.",
              "若每次概率是 1%，连续二十次没有抽到的概率约为 82%。改变抽样次数再观察。",
            );
    }
    $("#yes").onclick = () => {
      answer = true;
      show();
    };
    $("#no").onclick = () => {
      answer = false;
      show();
    };
    show();
    chart();
  }
  $("#lang").onclick = () => {
    zh = !zh;
    render();
  };
  render();
}
