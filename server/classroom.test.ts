import { afterEach, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";

const client = appRouter.createCaller({ user: null } as TrpcContext);
const previous = ENV.forgeApiKey;
afterEach(() => {
  ENV.forgeApiKey = previous;
  vi.unstubAllGlobals();
});

const input = {
  texts: ["hello $&"],
  taskType: "extraction" as const,
  promptTemplate: "Read {text}",
  model: "qwen-plus" as const,
  params: { temperature: 0, top_p: 0.7, max_tokens: 128, top_k: 20 },
};

function stub(results: unknown[]) {
  ENV.forgeApiKey = "test-only";
  const send = vi.fn(async (_url: string, _request: RequestInit) =>
    Response.json({
      choices: [{ message: { content: JSON.stringify({ results }) } }],
    }),
  );
  vi.stubGlobal("fetch", send);
  return send;
}

it("sends the same parameters and literal text shown in the snapshot", async () => {
  const send = stub([{ labels: ["example"], confidence: 1 }]);
  const response = await client.text.annotate(input);
  const body = JSON.parse(String(send.mock.calls[0][1].body));
  expect(body).toEqual(response.requestSnapshot.body);
  expect(body).toMatchObject({ ...input.params, model: "qwen-plus" });
  expect(body.messages[1].content).toBe("Read hello $&");
  expect(JSON.stringify(response)).not.toContain("test-only");
});

it("rejects incomplete batches", async () => {
  stub([]);
  await expect(client.text.annotate(input)).rejects.toThrow(/数量/);
});

it("rejects blank text before a paid request", async () => {
  const send = stub([]);
  await expect(
    client.text.annotate({ ...input, texts: [" "] }),
  ).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});

it("uses local simulation and reports the minimum validation loss without a key", async () => {
  ENV.forgeApiKey = "";
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  expect(await client.text.available()).toBe(false);
  const result = await client.lora.simulate({
    params: {
      learning_rate: 0.001,
      num_epochs: 4,
      lora_r: 8,
      lora_alpha: 16,
      lora_dropout: 0.1,
      batch_size: 4,
      warmup_ratio: 0.1,
      weight_decay: 0.01,
    },
    taskDescription: "demo",
    trainDataSummary: "fictional",
    sampleInputs: ["demo"],
  });
  const losses = result.trainingCurve.map(
    (x: { val_loss: number }) => x.val_loss,
  );
  expect(losses).toHaveLength(4);
  expect(result.metrics.bestEpoch).toBe(
    losses.indexOf(Math.min(...losses)) + 1,
  );
  expect(send).not.toHaveBeenCalled();
});
