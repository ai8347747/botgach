import { randomUUID, createHash } from 'node:crypto';
import { generateOpenAIEngineeringPlan } from './openai.js';
import { generateEngineeringPlan } from './gemini.js';

const drafts=new Map();
export async function createAICodeDraft({provider,task,context='',targetFile=''}){
  if(typeof task!=='string'||task.trim().length<15||task.length>2500)throw Object.assign(new Error('task must be 15 to 2500 characters'),{status:400});
  if(typeof context!=='string'||context.length>2500)throw Object.assign(new Error('context must be at most 2500 characters'),{status:400});
  if(typeof targetFile!=='string'||targetFile.length>180||targetFile.startsWith('/')||targetFile.includes('..')||targetFile.includes('\\'))throw Object.assign(new Error('Invalid targetFile path'),{status:400});
  const selected=provider|| (process.env.OPENAI_API_KEY?'openai':'gemini');
  const prompt=[
    'Create a proposed code change for BOTGACH. Return a complete implementation proposal with sections: FILE, PURPOSE, CODE, TESTS, RISKS.',
    'If multiple files are needed, repeat the FILE and CODE sections for each file.',
    'Code is untrusted and must never be executed automatically. Do not claim tests ran.',
    'Never include credentials, secrets, exchange order placement, live trading, or automatic execution.',
    'Use only clean-room implementations of documented formulas. Do not copy proprietary source.',
    'Requested task:',task.trim(),
    'Preferred target file:',targetFile||'Choose the smallest appropriate existing/new file.',
    'Project context:',context.trim()||'No additional context.'
  ].join('\n\n');
  const result=selected==='openai'?await generateOpenAIEngineeringPlan({task:prompt,context:'Produce code draft sections, not just a high-level plan.'}):selected==='gemini'?await generateEngineeringPlan({task:prompt,context:'Produce code draft sections, not just a high-level plan.'}):null;
  if(!result)throw Object.assign(new Error('Unsupported AI provider'),{status:400});
  const draft={id:randomUUID(),provider:selected,model:result.model,task:task.trim(),targetFile:targetFile||null,content:result.proposal,status:'ai-draft',approvalRequired:true,autoCommit:false,autoExecute:false,createdAt:new Date().toISOString()};
  draft.contentHash=createHash('sha256').update(draft.content).digest('hex');
  drafts.set(draft.id,draft);
  return draft;
}
export function getAICodeDraft(id){return drafts.get(id)||null;}
export function listAICodeDrafts(){return [...drafts.values()].map(({content,...meta})=>meta);}
