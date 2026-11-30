import { onRequestPost } from "./functions/api/speech.js";
export default {
 async fetch(request, env) {
   const path = new URL(request.url).pathname;
   if (path === "/api/speech") {
     if (request.method !== "POST") return new Response("Method not allowed", {status:405});
     return onRequestPost({request,env});
   }
   if(path.startsWith('/api/voice-model/')){
     if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
     const suffix=path.slice('/api/voice-model/'.length);
     if(!/^onnx-community\/Kokoro-82M-v1\.0-ONNX\/resolve\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9_./-]+$/.test(suffix)||suffix.split('/').includes('..'))return new Response('Not found',{status:404});
     const headers=new Headers();if(request.headers.has('Range'))headers.set('Range',request.headers.get('Range'));
     try{return await fetch('https://huggingface.co/'+suffix,{method:request.method,headers,redirect:'follow'});}catch{return new Response('Model upstream unavailable',{status:502});}
   }
   return env.ASSETS.fetch(request);
 }
};