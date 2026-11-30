import {build} from 'esbuild';
import {mkdir,copyFile,readdir} from 'node:fs/promises';
await mkdir('public/voice-runtime',{recursive:true});
await build({stdin:{contents:"import { env } from '@huggingface/transformers'; env.remoteHost = location.origin + '/api/voice-model/'; env.remotePathTemplate = '{model}/resolve/{revision}/'; env.backends.onnx.wasm.wasmPaths = location.origin + '/voice-runtime/'; env.backends.onnx.wasm.numThreads = 1; export { KokoroTTS } from 'kokoro-js';",resolveDir:process.cwd()},bundle:true,platform:'browser',format:'esm',outfile:'public/voice-runtime/kokoro.js',loader:{'.wasm':'file'},logLevel:'info'});
for(const dir of ['node_modules/onnxruntime-web/dist','node_modules/@huggingface/transformers/node_modules/onnxruntime-web/dist']){
 for(const f of await readdir(dir).catch(()=>[])){if(/\.wasm$|\.mjs$/.test(f))await copyFile(dir+'/'+f,'public/voice-runtime/'+f);}
}
