const API_BASE='https://generativelanguage.googleapis.com/v1beta/models';
export function geminiStatus(){
  return {provider:'Google Gemini API',configured:Boolean(process.env.GEMINI_API_KEY),model:process.env.GEMINI_MODEL||'gemini-2.5-flash',execution:'proposal-only',autoExecution:false};
}
export async function generateEngineeringPlan({task,context='' }){
  const key=process.env.GEMINI_API_KEY;
  if(!key)throw Object.assign(new Error('Gemini is not configured. Set GEMINI_API_KEY in the server environment.'),{status:503});
  if(typeof task!=='string'||task.trim().length<10||task.length>6000)throw Object.assign(new Error('task must be 10 to 6000 characters'),{status:400});
  if(typeof context!=='string'||context.length>6000)throw Object.assign(new Error('context must be at most 6000 characters'),{status:400});
  const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
  if(!/^[a-zA-Z0-9._-]+$/.test(model))throw Object.assign(new Error('Invalid GEMINI_MODEL'),{status:500});
  const prompt=[
    'You are BOTGACH engineering assistant for a crypto research and paper-trading platform.',
    'Return a concise engineering proposal with: objective, files likely affected, implementation plan, risks, and tests.',
    'If code is requested, propose code only as an untrusted draft for human review. Never claim tests were run.',
    'Never request secrets, never place live orders, never enable auto execution, and never copy proprietary paid indicator source.',
    'Use clean-room implementations from public mathematical descriptions. Clearly label assumptions.',
    'User task:',task.trim(),
    'Project context:',context.trim()||'No additional context.'
  ].join('\n\n');
  const response=await fetch(`${API_BASE}/${model}:generateContent`,{
    method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.2,maxOutputTokens:3000}})
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
    const message=payload.error?.message||'Gemini request failed';
    const status=response.status===429?429:response.status===401||response.status===403?502:502;
    throw Object.assign(new Error(message),{status});
  }
  const text=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('\n').trim();
  if(!text)throw Object.assign(new Error('Gemini returned no text candidate'),{status:502});
  return {provider:'gemini',model,proposal:text,trust:'untrusted-ai-draft',requiresHumanApproval:true,autoExecution:false};
}
