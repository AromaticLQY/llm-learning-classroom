// The browser and the Node checks use the same sampler and case definitions.
(function () {
  const math =
    typeof module !== "undefined"
      ? require("./lab.js")
      : { probabilities, sample };
  const cafes = [
    ["Tea", "茶"],
    ["Coffee", "咖啡"],
    ["Water", "水"],
    ["Juice", "果汁"],
  ];
  const topics = [
    ["Travel", "出行"],
    ["Housing", "住宿"],
    ["Fees", "学费"],
    ["Other", "其他"],
  ];
  const cases = [
    {
      id: "warm",
      skill: "temperature",
      scores: [2, 1, 1, 0.5],
      change: "temperature",
      from: 0.5,
      to: 2,
      title: [
        "Will tea gain probability when we raise the temperature?",
        "调高温度后，茶的理论概率会变大吗？",
      ],
      choices: [
        ["Yes, the leader gets stronger", "会，最高分的优势变大"],
        [
          "No, the leader loses some of its share",
          "不会，最高分所占的概率变小",
        ],
      ],
      key: 1,
      why: [
        "Dividing scores by a larger temperature narrows their gaps before softmax. Tea still leads, but lower scores get more probability.",
        "分数除以更高的温度后，进入 softmax 的差距缩小。茶仍然领先，但低分选项分走了更多概率。",
      ],
    },
    {
      id: "draw",
      skill: "seed",
      scores: [3, 2, 1, 0],
      change: "seed",
      from: 42,
      to: 43,
      title: [
        "Will a new seed change the probability of juice?",
        "换个随机种子，会改变果汁的理论概率吗？",
      ],
      choices: [
        ["No, only the random draws can change", "不会，改变的是抽样序列"],
        ["Yes, the seed changes the token scores", "会，种子会改写词元分数"],
      ],
      key: 0,
      why: [
        "Juice disappears from the second sample of 20. It still has the same positive probability on each draw. A seed chooses the random sequence.",
        "第二组的 20 次抽样里没有果汁，但它每次仍有相同的非零概率。种子决定抽样时使用的随机数序列。",
      ],
    },
    {
      id: "cut",
      skill: "top_p",
      scores: [2, 1, 0.7, 0.5],
      change: "top_p",
      from: 1,
      to: 0.7,
      title: [
        "How many drinks survive a top-p cutoff of 0.70?",
        "把 top-p 降到 0.70，几种饮品还可能被选中？",
      ],
      choices: [
        [
          "Two, once their combined share reaches 70%",
          "两种，前两项的累计概率已达 70%",
        ],
        [
          "Three, since 70% of four rounds up to three",
          "三种，四项乘以 70% 再向上取整",
        ],
      ],
      key: 0,
      why: [
        "Tea and coffee together cover about 73.4% before filtering. Top-p keeps the shortest ranked prefix that reaches the threshold, then rescales its probabilities.",
        "过滤前茶与咖啡合计约占 73.4%。按概率降序累加，达到阈值就停止，再把保留项的概率归一化。",
      ],
    },
    {
      id: "filter",
      skill: "top_p",
      scores: [4, 2, 1, 0.5],
      change: "top_p",
      from: 1,
      to: 0.8,
      title: [
        "A student help desk lowers top-p to 0.80. Can Housing still be sampled?",
        "学生服务台把 top-p 调至 0.80。住宿标签还能被抽中吗？",
      ],
      choices: [
        ["Yes, Housing had a positive score", "能，住宿的原始分数大于零"],
        ["No, Travel alone crosses the cutoff", "不能，出行一项就达到了阈值"],
      ],
      key: 1,
      why: [
        "Travel already accounts for more than 80%. The filter removes Housing even though its input score is positive. This changes which labels are possible.",
        "出行一项已超过 80%。住宿的原始分数虽为正，过滤后仍被排除，候选范围确实改变了。",
      ],
    },
    {
      id: "tie",
      skill: "temperature",
      scores: [1.9, 1.9, 1, 0.5],
      change: "temperature",
      from: 2,
      to: 0.5,
      title: [
        "Travel and Housing tie. As we cool the sampler, does Travel pull ahead in probability?",
        "出行与住宿并列第一。降低温度后，出行的理论概率会反超住宿吗？",
      ],
      choices: [
        ["Yes, Travel appears first in the list", "会，出行排在第一位"],
        [
          "No, both shares grow and remain equal",
          "不会，两者概率一起上升并保持相等",
        ],
      ],
      key: 1,
      why: [
        "At positive temperature equal scores remain equal. The counts can differ. The first-item tie rule in this lab applies only at temperature zero when selecting a single maximum.",
        "温度保持为正、top-p 为 1 时，相同分数的理论概率始终相同。实测次数可能不同。本实验仅在零温度取单个最高分时用列表顺序打破并列。",
      ],
    },
    {
      id: "missing",
      skill: "seed",
      scores: [4, 2, 1, 0.5],
      change: "seed",
      from: 6,
      to: 71,
      title: [
        "Housing vanished in 20 reruns. Did the sampler rule it out?",
        "重新抽样 20 次都没出现住宿。它被系统排除了吗？",
      ],
      choices: [
        [
          "No, a label with positive probability can be absent",
          "没有，概率非零也可能一次都没抽到",
        ],
        ["Yes, no hits imply zero probability", "是，零次出现就代表概率为零"],
      ],
      key: 0,
      why: [
        "Housing has about an 11.1% chance per draw. The probability of missing it 20 times is about 9.4%. Compare this with the earlier cutoff that truly excluded Housing.",
        "住宿每次约有 11.1% 的概率，连续 20 次未出现的概率仍约为 9.4%。与此前降低 top-p 真正排除住宿的情况对照。",
      ],
    },
  ];
  function run(c, value) {
    const params = {
      temperature: 1,
      top_p: 1,
      seed: 42,
      n: 20,
      [c.change]: value,
    };
    const ps = math.probabilities(c.scores, params.temperature, params.top_p);
    return {
      ...params,
      probabilities: ps,
      counts: math.sample(ps, params.n, params.seed),
    };
  }
  function grade(index, choice, confidence) {
    const c = cases[index];
    if (!c || ![0, 1].includes(choice) || ![50, 75, 95].includes(confidence))
      throw new RangeError("Invalid response");
    return {
      id: c.id,
      phase: index < 3 ? "guided" : "transfer",
      skill: c.skill,
      choice,
      confidence,
      correct: choice === c.key,
      answer: c.key,
    };
  }
  function report(responses) {
    if (responses.length !== cases.length)
      throw new Error("Finish all six decisions first");
    const trials = responses.map((r, i) => {
      const c = cases[i];
      const record = grade(i, r.choice, r.confidence);
      return {
        ...record,
        question: c.title,
        choices: c.choices,
        reason: c.why,
        tokens: i < 3 ? cafes : topics,
        scores: c.scores,
        A: run(c, c.from),
        B: run(c, c.to),
      };
    });
    return {
      format: "llm-classroom-1",
      scope:
        "Immediate practice with fixed synthetic scores. No delayed retention or causal claim.",
      confidenceScale: "Percent chance assigned to the selected answer",
      languageOrder: ["en", "zh"],
      pairedZero: {
        target: "Housing",
        filtered: trials[3].correct,
        possibleButMissing: trials[5].correct,
        bothCorrect: trials[3].correct && trials[5].correct,
      },
      guidedCorrect: trials.slice(0, 3).filter((r) => r.correct).length,
      transferCorrect: trials.slice(3).filter((r) => r.correct).length,
      confidentMisses: trials.filter((r) => !r.correct && r.confidence === 95)
        .length,
      trials,
    };
  }
  if (typeof module !== "undefined") {
    module.exports = { cases, run, grade, report };
    return;
  }
  const $ = (s) => document.querySelector(s);
  const tr = (en, zh) =>
    document.documentElement.lang.startsWith("zh") ? zh : en;
  const lang = (x) => tr(...x);
  const pct = (x) => (x * 100).toFixed(1) + "%";
  const root = $("#challenge");
  let responses = [],
    index = 0,
    choice = null,
    confidence = null;
  const concept = (skill) =>
    ({
      temperature: tr("Temperature", "温度"),
      seed: tr("Random seed", "随机种子"),
      top_p: "Top-p",
    })[skill];
  function evidence(i, reveal) {
    const c = cases[i],
      a = run(c, c.from),
      b = run(c, c.to);
    const tokens = i < 3 ? cafes : topics;
    return (
      '<div class="panel"><strong>' +
      concept(c.skill) +
      "　" +
      c.from +
      " → " +
      c.to +
      '</strong><span class="soft">' +
      tr("Only this setting changes", "只改变这一项") +
      " · " +
      Object.keys(a)
        .filter(
          (k) => ["temperature", "top_p", "seed"].includes(k) && k !== c.change,
        )
        .map((k) => concept(k) + " " + a[k])
        .join(" · ") +
      " · " +
      tr("20 draws", "20 次抽样") +
      "</span></div>" +
      "<table><thead><tr><th>" +
      tr("Token", "词元") +
      "</th><th>" +
      tr("Score", "分数") +
      "</th><th>" +
      tr("A chance", "A 概率") +
      "</th><th>" +
      tr("A hits", "A 次数") +
      "</th>" +
      (reveal
        ? "<th>" +
          tr("B chance", "B 概率") +
          "</th><th>" +
          tr("B hits", "B 次数") +
          "</th>"
        : "") +
      "</tr></thead><tbody>" +
      tokens
        .map(
          (token, k) =>
            '<tr><th scope="row">' +
            lang(token) +
            "</th><td>" +
            c.scores[k] +
            "</td><td>" +
            pct(a.probabilities[k]) +
            '<div class="motif"><span style="width:' +
            pct(a.probabilities[k]) +
            '"></span></div></td><td>' +
            a.counts[k] +
            "</td>" +
            (reveal
              ? "<td>" +
                pct(b.probabilities[k]) +
                '<div class="motif"><span style="background:#188478;width:' +
                pct(b.probabilities[k]) +
                '"></span></div></td><td>' +
                b.counts[k] +
                "</td>"
              : "") +
            "</tr>",
        )
        .join("") +
      "</tbody></table>"
    );
  }
  function results(i) {
    const row = responses[i],
      c = cases[i];
    return (
      '<p class="answer-note"><strong class="' +
      (row.correct ? "good" : "miss") +
      '">' +
      (row.correct
        ? tr("Correct", "判断正确")
        : tr("Revisit this", "需要复查")) +
      " · " +
      row.confidence +
      "%</strong>　" +
      lang(c.choices[row.choice]) +
      "</p>" +
      (!row.correct
        ? "<p><b>" +
          tr("Answer", "参考答案") +
          "</b>　" +
          lang(c.choices[c.key]) +
          "</p>"
        : "") +
      "<p>" +
      lang(c.why) +
      "</p>" +
      evidence(i, true)
    );
  }
  function contrast(stats) {
    const [filtered, missed] = [stats.trials[3], stats.trials[5]];
    return (
      '<div class="panel" id="contrast"><strong>' +
      tr("The same zero, two different causes", "同为零次，两种原因") +
      "</strong><p>" +
      tr(
        "Housing never appears in either set of 20. Which run makes Housing impossible?",
        "两组各抽 20 次，住宿都没有出现。哪一组中，住宿从理论上就不可能被抽到？",
      ) +
      "</p>" +
      "<table><thead><tr><th>" +
      tr("Run", "实验") +
      "</th><th>" +
      tr("Housing chance", "住宿概率") +
      "</th><th>" +
      tr("Hits", "次数") +
      "</th><th>" +
      tr("Your call", "你的判断") +
      "</th></tr></thead><tbody>" +
      [filtered, missed]
        .map(
          (r, i) =>
            '<tr><th scope="row">' +
            (i === 0 ? "4 · Top-p" : "6 · " + concept("seed")) +
            "</th><td>" +
            pct(r.B.probabilities[1]) +
            "</td><td>" +
            r.B.counts[1] +
            '</td><td class="' +
            (r.correct ? "good" : "miss") +
            '">' +
            (r.correct ? tr("Correct", "对") : tr("Review", "复查")) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table>" +
      tr(
        "Run 4 removes Housing. In run 6 it can still appear on the next draw.",
        "第 4 题中，住宿已被过滤。第 6 题中，下一次仍可能抽中住宿。",
      ) +
      "</div>"
    );
  }
  function finish() {
    const stats = report(responses);
    const priority = responses
      .map((r, i) => ({ ...r, i }))
      .filter((r) => !r.correct)
      .sort((a, b) => b.confidence - a.confidence || b.i - a.i)[0];
    const headline = priority
      ? tr("Recheck ", "建议复查") + concept(priority.skill)
      : tr("Six decisions, all correct", "六个判断全部正确");
    const next = priority
      ? {
          temperature: tr(
            "Try a tie at temperature 0.5 with top-p 1. Compare probabilities and counts.",
            "试用并列分数、温度 0.5 和 top-p 1，对比概率与次数。",
          ),
          seed: tr(
            "Hold the scores fixed. Save A and resample 20 draws to see which counts can move.",
            "固定分数，保存 A，再抽 20 次，观察哪些计数变化。",
          ),
          top_p: tr(
            "Choose one favorite. Lower top-p until only one token survives.",
            "选择明显领先的分数分布，降低 top-p 直至只剩一个词元。",
          ),
        }[priority.skill]
      : tr(
          "Design a case where two tokens tie but only one is kept.",
          "设计一组两个词元分数并列、却只保留一个的实验。",
        );
    root.innerHTML =
      '<div class="eyebrow">' +
      tr("SESSION REVIEW", "本轮复盘") +
      '</div><h1 tabindex="-1">' +
      headline +
      "</h1><p>" +
      next +
      "</p>" +
      '<div class="statbox">' +
      [
        [tr("Guided", "引导练习"), stats.guidedCorrect + " / 3"],
        [tr("New context", "迁移练习"), stats.transferCorrect + " / 3"],
        [tr("Misses at 95%", "95% 把握却答错"), stats.confidentMisses],
      ]
        .map(([n, v]) => "<div>" + n + '<b class="stat">' + v + "</b></div>")
        .join("") +
      "</div>" +
      '<p class="soft">' +
      tr(
        "These six answers describe this attempt only. They cannot establish long-term retention.",
        "六次判断仅反映本次作答，无法说明长期记忆效果。",
      ) +
      "</p>" +
      contrast(stats) +
      responses
        .map(
          (r, i) =>
            "<details " +
            (priority?.i === i ? "open" : "") +
            '><summary><span class="' +
            (r.correct ? "good" : "miss") +
            '">' +
            (i + 1) +
            " · " +
            concept(r.skill) +
            "　" +
            (r.correct ? "✓" : "×") +
            "</span>" +
            lang(cases[i].title) +
            "</summary>" +
            results(i) +
            "</details>",
        )
        .join("") +
      '<div class="row"><button class="primary" id="record">' +
      tr("Download session JSON", "导出本轮 JSON") +
      '</button><button id="again">' +
      tr("Start fresh", "重新开始") +
      "</button></div>";
    $("#record").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(stats, null, 2)], {
          type: "application/json",
        }),
      );
      a.download = "classroom-session.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $("#again").onclick = () => {
      responses = [];
      index = 0;
      choice = confidence = null;
      draw(true);
    };
  }
  function draw(focus = false) {
    const challenge = location.hash === "#challenge";
    $("#sandbox").hidden = challenge;
    root.hidden = !challenge;
    $("#modes").setAttribute("aria-label", tr("Activities", "学习方式"));
    $("#modes").innerHTML =
      '<a href="#sandbox" ' +
      (!challenge ? 'aria-current="page"' : "") +
      ">" +
      tr("Experiment", "自由实验") +
      '</a><a href="#challenge" ' +
      (challenge ? 'aria-current="page"' : "") +
      ">" +
      tr("Prediction challenge", "预测挑战") +
      "</a>";
    if (!challenge) return;
    if (index === 6) finish();
    else {
      const c = cases[index],
        guided = index < 3,
        locked = responses[index] !== undefined;
      root.innerHTML =
        '<div class="row"><div class="eyebrow">' +
        (guided
          ? tr("CAFÉ · GUIDED", "咖啡馆 · 引导练习")
          : tr("HELP DESK · NEW CONTEXT", "学生服务台 · 迁移练习")) +
        "　" +
        (index + 1) +
        ' / 6</div><div aria-hidden="true" class="steps">' +
        cases
          .map(
            (_, i) =>
              '<i class="' +
              (i === index ? "current" : i < index ? "filled" : "") +
              '"></i>',
          )
          .join("") +
        "</div></div>" +
        '<h1 tabindex="-1">' +
        lang(c.title) +
        "</h1>" +
        (locked
          ? results(index) +
            '<button id="next" class="primary">' +
            (index === 2
              ? tr("Try a new context →", "进入迁移练习 →")
              : tr("Next prediction →", "下一题 →")) +
            "</button>"
          : "<p>" +
            (guided
              ? tr(
                  "Use run A to predict B. You get feedback on the first three decisions. Then try three new examples before seeing the answers.",
                  "根据 A 预测 B。前三次判断后立即讲解，后三次换场景，全部完成后再揭晓。",
                )
              : tr(
                  "Each label is one possible output. Feedback stays hidden until all three decisions are in.",
                  "每个标签代表一个可能的输出。完成三个判断后再统一查看反馈。",
                )) +
            "</p>" +
            evidence(index, false) +
            '<form id="predict"><fieldset><legend>' +
            tr("Your prediction", "你的预测") +
            '</legend><div class="choices">' +
            c.choices
              .map(
                (o, k) =>
                  '<label><input required type="radio" name="choice" value="' +
                  k +
                  '" ' +
                  (choice === k ? "checked" : "") +
                  ">" +
                  lang(o) +
                  "</label>",
              )
              .join("") +
            "</div></fieldset>" +
            "<fieldset><legend>" +
            tr("How sure are you?", "你有多大把握？") +
            '</legend><div class="confidence">' +
            [50, 75, 95]
              .map(
                (v) =>
                  '<label><input required type="radio" name="confidence" value="' +
                  v +
                  '" ' +
                  (confidence === v ? "checked" : "") +
                  ">" +
                  v +
                  "%</label>",
              )
              .join("") +
            "</div></fieldset>" +
            '<div class="row"><button id="lock" class="primary">' +
            (guided
              ? tr("Lock & reveal", "确认并看讲解")
              : index === 5
                ? tr("Finish & review", "完成并复盘")
                : tr("Lock & continue", "确认并继续")) +
            "</button><small>" +
            tr("Fixed examples · Cleared on reload", "固定样例 · 刷新即清空") +
            "</small></div></form>");
      if (locked)
        $("#next").onclick = () => {
          index++;
          draw(true);
        };
      else {
        const form = $("#predict");
        form.onchange = (e) => {
          if (e.target.name === "choice") choice = +e.target.value;
          else confidence = +e.target.value;
        };
        form.onsubmit = (e) => {
          e.preventDefault();
          const fields = new FormData(form);
          responses.push(
            grade(index, +fields.get("choice"), +fields.get("confidence")),
          );
          choice = confidence = null;
          if (!guided) index++;
          draw(true);
        };
      }
    }
    if (focus) {
      root.querySelector("h1").focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    }
  }
  window.addEventListener("hashchange", () => draw(true));
  $("#lang").addEventListener("click", () => draw());
  draw();
})();
