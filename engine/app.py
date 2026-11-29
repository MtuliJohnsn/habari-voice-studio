import io
import os
import secrets
from fastapi import Header
from fastapi.middleware.cors import CORSMiddleware
import threading
import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, Field
from kokoro import KPipeline

app = FastAPI(title="Habari local speech engine")
origins = [s.strip() for s in os.getenv("HABARI_ORIGINS", "").split(",") if s.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET","POST"], allow_headers=["Content-Type","Authorization"])
lock = threading.Lock()
pipeline = None
RATE = 24000
MAX_SAMPLES = RATE * 3600

class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=60000)
    voice: str = "af_heart"

@app.get("/health")
def health():
    return {"status": "ok", "max_seconds": 3600, "languages": ["en-US"]}

@app.post("/speech")
def speech(request: SpeechRequest, authorization: str = Header(default="")):
    token = os.getenv("HABARI_ENGINE_TOKEN", "")
    if not token or not secrets.compare_digest(authorization, "Bearer " + token):
        raise HTTPException(401, "Engine authorization required")
    global pipeline
    if request.voice not in {"af_heart", "am_michael"}:
        raise HTTPException(400, "Unsupported voice")
    if not request.text.strip() or len(request.text.split()) > 9000:
        raise HTTPException(400, "Empty script or script exceeds word limit")
    if not lock.acquire(blocking=False):
        raise HTTPException(429, "Engine busy")
    try:
        if pipeline is None:
            pipeline = KPipeline(lang_code="a")
        chunks = []
        total = 0
        for _, _, audio in pipeline(request.text, voice=request.voice):
            samples = np.asarray(audio, dtype=np.float32)
            total += len(samples)
            if total > MAX_SAMPLES:
                raise HTTPException(422, "Generated speech exceeds 60 minutes")
            chunks.append(samples)
        if not chunks:
            raise HTTPException(422, "No speech generated")
        output = io.BytesIO()
        sf.write(output, np.concatenate(chunks), RATE, format="WAV", subtype="PCM_16")
        return Response(output.getvalue(), media_type="audio/wav", headers={"Content-Disposition": "attachment; filename=habari-speech.wav"})
    finally:
        lock.release()
