import { Router } from 'express';
import { geminiStatus, generateEngineeringPlan } from '../services/gemini.js';
import { openaiStatus, generateOpenAIEngineeringPlan } from '../services/openai.js';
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
