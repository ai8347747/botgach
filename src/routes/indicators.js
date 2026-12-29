import { Router } from 'express';
import { listIndicatorTemplates, calculateIndicator, createIndicatorDraft, getDraft } from '../services/indicatorLab.js';
export const indicatorRouter=Router();
indicatorRouter.get('/',(_req,res)=>res.json({success:true,data:listIndicatorTemplates(),note:'Original BOTGACH implementations; not copies of protected paid source.'}));
indicatorRouter.post('/calculate',(req,res,next)=>{try{const {id,candles,params}=req.body||{};res.json({success:true,data:calculateIndicator(id,candles,params)});}catch(e){next(e);}});
indicatorRouter.post('/generate',(req,res,next)=>{try{res.status(201).json({success:true,data:createIndicatorDraft(req.body)});}catch(e){next(e);}});
indicatorRouter.get('/drafts/:id',(req,res)=>{const d=getDraft(req.params.id);if(!d)return res.status(404).json({success:false,error:'Draft not found'});res.json({success:true,data:d});});
