import { Router } from 'express';
import { geminiStatus, generateEngineeringPlan } from '../services/gemini.js';
import { openaiStatus, generateOpenAIEngineeringPlan } from '../services/openai.js';
import { createAICodeDraft, getAICodeDraft, listAICodeDrafts } from '../services/aiCodeDrafts.js';
import { validateAICodeDraft } from '../services/aiDraftValidator.js';
export const aiRouter=Router();
aiRouter.get('/status',(_req,res)=>res.json({success:true,data:{providers:{openai:openaiStatus(),gemini:geminiStatus()},defaultProvider:process.env.OPENAI_API_KEY?'openai':process.env.GEMINI_API_KEY?'gemini':null,execution:'proposal-only',autoExecution:false}}));
aiRouter.post('/engineering-plan',async(req,res,next)=>{
  try{
    const {provider,task,context}=req.body||{};
    const selected=provider|| (process.env.OPENAI_API_KEY?'openai':'gemini');
    const result=selected==='openai'?await generateOpenAIEngineeringPlan({task,context}):selected==='gemini'?await generateEngineeringPlan({task,context}):null;
    if(!result)throw Object.assign(new Error('Unsupported AI provider. Choose openai or gemini.'),{status:400});
    res.json({success:true,data:result});
  }catch(e){next(e);}
});
aiRouter.post('/code-drafts',async(req,res,next)=>{
  try{const draft=await createAICodeDraft(req.body||{});res.status(201).json({success:true,data:draft});}
  catch(e){next(e);}
});
aiRouter.get('/code-drafts',(_req,res)=>res.json({success:true,data:listAICodeDrafts()}));
aiRouter.get('/code-drafts/:id',(req,res)=>{const draft=getAICodeDraft(req.params.id);if(!draft)return res.status(404).json({success:false,error:'Draft not found'});res.json({success:true,data:draft});});

aiRouter.post('/code-drafts/:id/validate',(req,res,next)=>{try{res.json({success:true,data:validateAICodeDraft(req.params.id)});}catch(e){next(e);}});
