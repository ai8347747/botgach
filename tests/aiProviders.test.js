import test from 'node:test';
import assert from 'node:assert/strict';
import { openaiStatus, generateOpenAIEngineeringPlan } from '../src/services/openai.js';
import { geminiStatus, generateEngineeringPlan } from '../src/services/gemini.js';

const originalFetch = globalThis.fetch;
const originalEnv = {
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL
};
function restoreEnv() {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
}

test('provider status never exposes credentials', () => {
  process.env.OPENAI_API_KEY = 'test-openai-secret';
  process.env.GEMINI_API_KEY = 'test-gemini-secret';
  const openai = openaiStatus();
  const gemini = geminiStatus();
  assert.equal(openai.configured, true);
  assert.equal(gemini.configured, true);
  assert.equal(JSON.stringify(openai).includes('test-openai-secret'), false);
  assert.equal(JSON.stringify(gemini).includes('test-gemini-secret'), false);
  restoreEnv();
});

test('OpenAI rejects missing key and invalid task before network access', async () => {
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(generateOpenAIEngineeringPlan({ task: 'A valid task description' }), e => e.status === 503);
  process.env.OPENAI_API_KEY = 'test-key';
  await assert.rejects(generateOpenAIEngineeringPlan({ task: 'short' }), e => e.status === 400);
  restoreEnv();
});

test('OpenAI adapter uses Responses API and returns an untrusted proposal', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.OPENAI_MODEL = 'gpt-4.1-mini';
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return { ok: true, json: async () => ({ output: [{ content: [{ type: 'output_text', text: 'Review the code and add tests.' }] }] }) };
  };
  const result = await generateOpenAIEngineeringPlan({ task: 'Review the indicator engine and propose tests' });
  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal(request.options.headers.authorization, 'Bearer test-key');
  assert.equal(request.body.store, false);
  assert.equal(result.proposal, 'Review the code and add tests.');
  assert.equal(result.requiresHumanApproval, true);
  assert.equal(result.autoExecution, false);
  restoreEnv();
});

test('OpenAI rate limit errors are returned as 429', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'Rate limit reached' } }) });
  await assert.rejects(generateOpenAIEngineeringPlan({ task: 'Review this code and recommend tests' }), e => e.status === 429);
  restoreEnv();
});

test('Gemini adapter validates configuration and returns an untrusted proposal', async () => {
  delete process.env.GEMINI_API_KEY;
  await assert.rejects(generateEngineeringPlan({ task: 'Review the indicator engine' }), e => e.status === 503);
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'gemini-2.5-flash';
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Add edge-case tests.' }] } }] }) };
  };
  const result = await generateEngineeringPlan({ task: 'Review the indicator engine and recommend tests' });
  assert.match(request.url, /gemini-2\.5-flash:generateContent$/);
  assert.equal(request.options.headers['x-goog-api-key'], 'test-key');
  assert.equal(result.proposal, 'Add edge-case tests.');
  assert.equal(result.requiresHumanApproval, true);
  assert.equal(result.autoExecution, false);
  restoreEnv();
});
