import { getAICodeDraft } from './aiCodeDrafts.js';

const blocked=[
  {name:'dynamic-code-execution',pattern:/\b(eval|Function)\s*\(/},
  {name:'child-process',pattern:/from\s*['"]node:child_process['"]|require\s*\(\s*['"]child_process['"]\s*\)/},
  {name:'filesystem-access',pattern:/from\s*['"]node:fs(?:\/promises)?['"]|require\s*\(\s*['"]fs(?:\/promises)?['"]\s*\)/},
  {name:'network-access',pattern:/\b(fetch|WebSocket)\s*\(/},
  {name:'exchange-order-execution',pattern:/\b(createOrder|placeOrder|futuresOrder|newOrder)\s*\(/i},
  {name:'secret-material',pattern:/\b(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,})\b/}
];
const pathOk=p=>typeof p==='string'&&p.length<=180&&!p.startsWith('/')&&!p.split('/').some(x=>x==='..')&&!p.includes('\\')&&/^[a-zA-Z0-9_./-]+$/.test(p);
export function validateAICodeDraft(id){
  const draft=getAICodeDraft(id);
  if(!draft)throw Object.assign(new Error('Draft not found'),{status:404});
  const text=draft.content||'';
  const issues=[];
  if(text.length<80)issues.push('proposal-too-short');
  if(!/\b(FILE|file path|filename)\s*:/i.test(text))issues.push('missing-file-section');
  if(!/\b(CODE|implementation)\s*:/i.test(text))issues.push('missing-code-section');
  if(!/\b(TESTS|test cases)\s*:/i.test(text))issues.push('missing-tests-section');
  if(!/\b(RISKS|risk)\s*:/i.test(text))issues.push('missing-risks-section');
  for(const rule of blocked)if(rule.pattern.test(text))issues.push('blocked-pattern:'+rule.name);
  if(draft.targetFile&&!pathOk(draft.targetFile))issues.push('invalid-target-path');
  return {draftId:id,contentHash:draft.contentHash,valid:issues.length===0,issues,checks:{proposalStructure:!issues.some(x=>x.startsWith('missing-')||x==='proposal-too-short'),secretPatternScan:!issues.includes('blocked-pattern:secret-material'),unsafeCapabilityScan:!issues.some(x=>x.startsWith('blocked-pattern:')&&x!=='blocked-pattern:secret-material'),pathPolicy:!issues.includes('invalid-target-path')},execution:'not-executed',sandbox:'not-configured',approvalRequired:true,autoCommit:false,autoExecution:false,validatedAt:new Date().toISOString()};
}
