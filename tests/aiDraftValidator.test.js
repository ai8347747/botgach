import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAICodeDraft } from '../src/services/aiDraftValidator.js';
test('validator returns 404 for unknown draft ids',()=>{
  assert.throws(()=>validateAICodeDraft('missing-draft'),e=>e.status===404);
});
