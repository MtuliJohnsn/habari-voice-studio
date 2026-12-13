export async function onRequestPost({request,env}) {
  const fail=(message,status)=>Response.json({error:message},{status});
  if (!env.AI) return fail("AI binding not configured",503);
  if (Number(request.headers.get("Content-Length"))>16000) return fail("Request too large",413);
  let body;
  try { const raw=await request.text(); if(raw.length>16000)return fail("Request too large",413); body=JSON.parse(raw); } catch {return fail("Invalid JSON",400);}
  const {text,voice}=body||{};
  if(typeof text!=="string"||!text.trim()||text.length>2000)return fail("Use 1–2000 characters per request",400);
  const speakers={af_heart:"asteria",am_michael:"orion",luna:"luna",stella:"stella",athena:"athena",hera:"hera",arcas:"arcas",perseus:"perseus",angus:"angus",orpheus:"orpheus",helios:"helios",zeus:"zeus"};
  const speaker=Object.hasOwn(speakers,voice)?speakers[voice]:null;
  if(!speaker)return fail("Unsupported voice",400);
  try {
    const result=await env.AI.run("@cf/deepgram/aura-1",{text,speaker,encoding:"linear16",container:"wav",sample_rate:24000},{returnRawResponse:true});
    if(!(result instanceof Response)){console.error("Unexpected speech response");return fail("Speech provider returned an unexpected response",502);} if(!result.ok){console.error("Speech provider HTTP",result.status);return fail("Speech provider HTTP "+result.status,result.status===429?429:503);}
    return new Response(result.body,{headers:{"Content-Type":"audio/wav","Cache-Control":"no-store"}});
  } catch(e) {const detail=String(e?.message||e);console.error("Speech provider failure",detail);const quota=/quota|neurons|rate.limit|\b429\b|\b4006\b/i.test(detail);return fail(quota?"AI quota or rate limit reached":"AI provider failed; check Worker logs",quota?429:503);}
}