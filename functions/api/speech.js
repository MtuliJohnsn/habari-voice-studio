export async function onRequestPost({request,env}) {
  const fail=(message,status)=>Response.json({error:message},{status});
  if (!env.HABARI_ENGINE_TOKEN || request.headers.get("Authorization") !== "Bearer "+env.HABARI_ENGINE_TOKEN) return fail("Engine token required",401);
  if (!env.AI) return fail("AI binding not configured",503);
  if (Number(request.headers.get("Content-Length"))>16000) return fail("Request too large",413);
  let body;
  try { const raw=await request.text(); if(raw.length>16000)return fail("Request too large",413); body=JSON.parse(raw); } catch {return fail("Invalid JSON",400);}
  const {text,voice}=body||{};
  if(typeof text!=="string"||!text.trim()||text.length>2000)return fail("Use 1–2000 characters per request",400);
  const speaker={af_heart:"asteria",am_michael:"orion"}[voice];
  if(!speaker)return fail("Unsupported voice",400);
  try {
    const result=await env.AI.run("@cf/deepgram/aura-1",{text,speaker,encoding:"linear16",container:"wav",sample_rate:24000},{returnRawResponse:true});
    if(!(result instanceof Response)||!result.ok)return fail("Speech service unavailable or quota exhausted",503);
    return new Response(result.body,{headers:{"Content-Type":"audio/wav","Cache-Control":"no-store"}});
  } catch {return fail("Speech service unavailable or quota exhausted",503);}
}