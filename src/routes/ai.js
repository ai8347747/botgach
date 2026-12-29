import { Router } from 'express';
import { geminiStatus, generateEngineeringPlan } from '../services/gemini.js';
export const aiRouter=Router();
aiRouter.get('/status',(_req,res)=>res.json({success:true,data:geminiStatus()}));
aiRouter.post('/engineering-plan',async(req,res,next)=>{
  try{const result=await generateEngineeringPlan(req.body||{});res.json({success:true,data:result});}
  catch(e){next(e);}
});
