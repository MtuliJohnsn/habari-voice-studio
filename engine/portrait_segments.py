"""Run inside a configured SadTalker environment. Experimental."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
import soundfile as sf

def run(*args):
    subprocess.run([str(a) for a in args], check=True)

def digest(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--photo", required=True, type=Path)
    p.add_argument("--audio", required=True, type=Path)
    p.add_argument("--sadtalker", required=True, type=Path)
    p.add_argument("--work", required=True, type=Path)
    p.add_argument("--permission", action="store_true", required=True)
    a = p.parse_args()
    photo, audio, root, work = [x.resolve() for x in (a.photo,a.audio,a.sadtalker,a.work)]
    info = sf.info(audio)
    if not 0 < info.duration <= 3600:
        raise ValueError("Audio must be between zero and 60 minutes")
    key = hashlib.sha256((digest(photo)+digest(audio)).encode()).hexdigest()[:24]
    work = work / key
    work.mkdir(parents=True, exist_ok=True)
    clips = []
    with sf.SoundFile(audio) as source:
        step = source.samplerate * 30
        count = (len(source)+step-1)//step
        for i in range(count):
            data = source.read(step)
            wav = work / f"{i:04d}.wav"
            clip = work / f"{i:04d}.mp4"
            if not clip.exists():
                sf.write(wav,data,source.samplerate)
                folder = work / f"render_{i:04d}"
                folder.mkdir(exist_ok=True)
                subprocess.run(["python", "inference.py", "--driven_audio", str(wav), "--source_image", str(photo), "--result_dir", str(folder), "--still"], cwd=root, check=True)
                outputs = list(folder.glob("*.mp4"))
                if not outputs:
                    raise RuntimeError("No rendered segment found")
                temp = clip.with_suffix(".tmp.mp4")
                run("ffmpeg","-y","-i",max(outputs,key=lambda x:x.stat().st_mtime),"-an","-vf","fps=25,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2,setsar=1","-c:v","libx264","-pix_fmt","yuv420p",temp)
                temp.replace(clip)
            clips.append(clip)
            print(f"Completed {i+1}/{count}", flush=True)
    listing = work / "segments.txt"
    listing.write_text("".join(f"file '{c.name}'\n" for c in clips))
    output = work / "finished.mp4"
    run("ffmpeg","-y","-f","concat","-safe","0","-i",listing,"-i",audio,"-map","0:v:0","-map","1:a:0","-c:v","copy","-c:a","aac","-shortest","-t","3600","-movflags","+faststart",output)
    print(output)

if __name__ == "__main__":
    main()
