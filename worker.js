import { onRequestPost } from "./functions/api/speech.js";
export default {
 async fetch(request, env) {
   const path = new URL(request.url).pathname;
   if (path === "/api/speech") {
     if (request.method !== "POST") return new Response("Method not allowed", {status:405});
     return onRequestPost({request,env});
   }
   return env.ASSETS.fetch(request);
 }
};