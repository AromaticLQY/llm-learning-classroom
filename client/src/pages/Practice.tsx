import { useState } from "react";

const exercises = [
  {
    prompt: "同一句话重复标注五次，都被标成正面。你能确定什么？",
    options: ["它一定是正面", "五次标签一致，正确性仍要核对", "模型没有随机性"],
    key: 1,
    why: "一致性描述重复结果。判断准确率还需要独立的参考标签和更多样本。",
  },
  {
    prompt: "想检验温度对输出的影响，哪组实验更有说服力？",
    options: [
      "固定模型、输入和其他参数，每个温度重复多次",
      "同时修改温度和提示词",
      "不同模型各调用一次",
    ],
    key: 0,
    why: "控制其他变量并重复采样，才能区分参数变化和偶然差异。",
  },
  {
    prompt:
      "三轮训练的验证损失依次为 0.8、0.5、0.7，训练损失持续下降。仅按验证损失选哪轮？",
    options: ["第一轮", "第三轮", "第二轮"],
    key: 2,
    why: "第二轮的验证损失最低。训练集上的进步不一定出现在新样本上。",
  },
];

export default function Practice() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const item = exercises[index];
  const answered = index < answers.length;
  const wrong = exercises.filter((e, i) => answers[i] !== e.key);
  return (
    <section className="max-w-2xl mx-auto rounded-xl border bg-card p-6 space-y-5">
      <p className="text-sm text-muted-foreground">
        本地练习 · 无需登录或密钥 · 刷新后清空
      </p>
      {item ? (
        <>
          <h2 className="text-xl font-semibold">
            {index + 1} / {exercises.length}　{item.prompt}
          </h2>
          {item.options.map((option, i) => (
            <button
              key={option}
              disabled={answered}
              className={
                "block w-full rounded-lg border p-3 text-left hover:bg-muted " +
                (answered && item.key === i ? "border-green-600" : "")
              }
              onClick={() => setAnswers([...answers, i])}
            >
              {option}
              {answers[index] === i ? "（你的选择）" : ""}
            </button>
          ))}
          {answered && (
            <div role="status">
              <p>
                {answers[index] === item.key ? "正确。" : "再想想。"}
                {item.why}
              </p>
              <button
                className="mt-4 rounded-lg bg-primary text-primary-foreground px-5 py-2"
                onClick={() => setIndex(index + 1)}
              >
                {index === exercises.length - 1 ? "查看结果" : "下一题"}
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <h2 className="text-xl">
            答对 {exercises.length - wrong.length} / {exercises.length}
          </h2>
          {wrong.map((e) => (
            <p key={e.prompt}>
              {e.prompt}
              <br />
              {e.why}
            </p>
          ))}
          <button
            className="underline"
            onClick={() => {
              setIndex(0);
              setAnswers([]);
            }}
          >
            再练一次
          </button>
        </>
      )}
    </section>
  );
}
