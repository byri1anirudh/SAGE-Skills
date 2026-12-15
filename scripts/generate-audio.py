"""Timed 24 kbps mono narration. Voices, rate, and pitch come from each catalog part."""
import asyncio
import difflib
import json
import re
import subprocess
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
FILES = ROOT / "src/sage/narration/files"
TICK = 10_000


def existing_timings() -> dict:
    """Reuse committed timings when the mp3 is already on disk."""
    index = (ROOT / "src/sage/narration/index.ts").read_text()
    marker = "export const narration: Record<string, NarrationClip> = "
    start = index.find(marker)
    if start < 0:
        return {}
    body = index[start + len(marker):].strip()
    if body.endswith(";"):
        body = body[:-1]
    body = re.sub(r",(\s*})", r"\1", body)
    return json.loads(body)


EXISTING = existing_timings()


def tokens(text: str) -> list[str]:
    return re.findall(r"\S+", text.strip())


def norm(word: str) -> str:
    return re.sub(r"[^\w₹]+", "", word, flags=re.UNICODE).lower()


def run(args: list[str]) -> None:
    subprocess.run(args, check=True)


def duration_ms(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        text=True,
    )
    return float(out.strip() or "0") * 1000


def silence(ms: int, dest: Path) -> None:
    if dest.exists():
        return
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", f"{ms / 1000:.3f}", str(dest)])


async def speak_once(text: str, voice: str, rate: str, pitch: str) -> tuple[bytes, list[dict]]:
    comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary", max_retries=2, retry_delay=0.8)
    audio = bytearray()
    words = []
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            audio += chunk["data"]
        elif chunk["type"] == "WordBoundary":
            start = chunk["offset"] / TICK
            words.append({"t": chunk["text"], "s": round(start, 1), "e": round(start + chunk["duration"] / TICK, 1)})
    if not audio:
        raise RuntimeError("empty audio")
    return bytes(audio), words


async def speak(text: str, voice: str, rate: str, pitch: str) -> tuple[bytes, list[dict]]:
    attempts = [(voice, rate, pitch)]
    if voice != "en-IN-NeerjaNeural":
        attempts.append((voice, "+0%", "+0Hz"))
    last: Exception | None = None
    for chosen, chosen_rate, chosen_pitch in attempts:
        for _ in range(2):
            try:
                return await speak_once(text, chosen, chosen_rate, chosen_pitch)
            except Exception as error:
                last = error
                await asyncio.sleep(0.8)
    raise last or RuntimeError("no audio")


def align_tokens(spoken: str, words: list[dict]) -> list[dict]:
    expected = tokens(spoken)
    got = [norm(word["t"]) for word in words]
    want = [norm(token) for token in expected]
    timed: list[dict] = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=want, b=got, autojunk=False).get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                src = words[j1 + offset]
                timed.append({"t": expected[i1 + offset], "s": src["s"], "e": src["e"]})
        elif tag in ("replace", "delete"):
            span = words[j1:j2] or [{"s": timed[-1]["e"] if timed else 0, "e": timed[-1]["e"] if timed else 0}]
            for offset, token in enumerate(expected[i1:i2]):
                src = span[min(offset, len(span) - 1)]
                timed.append({"t": token, "s": src["s"], "e": src["e"]})
        elif tag == "insert" and timed:
            timed[-1]["e"] = words[j2 - 1]["e"]
    return timed


def highlight_slice(part: dict, timed: list[dict]) -> list[dict]:
    highlight = part.get("highlight") or part["text"]
    spoken_count = len(tokens(part["text"]))
    keep = len(tokens(highlight))
    if keep <= spoken_count:
        return timed[spoken_count - keep:]
    return timed


def shift(words: list[dict], cursor: float) -> list[dict]:
    return [{"t": word["t"], "s": round(word["s"] + cursor, 1), "e": round(word["e"] + cursor, 1)} for word in words]


async def one(item: dict, sem: asyncio.Semaphore) -> dict:
    async with sem:
        parts = [part for part in item["parts"] if part.get("text", "").strip()]
        signature = json.dumps(parts, ensure_ascii=False, sort_keys=True)
        mp3 = FILES / f"{item['id']}.mp3"
        cache = Path("/tmp/narration-cache") / f"{item['id']}.v2.json"
        cache.parent.mkdir(parents=True, exist_ok=True)
        if mp3.exists() and cache.exists():
            saved = json.loads(cache.read_text())
            if saved.get("signature") == signature:
                return {"id": item["id"], "parts": saved["parts"]}
        force_gap = any(part.get("key") == "prompt" and int(part.get("pauseAfterMs") or 0) >= 600 for part in parts)
        reused = None if force_gap else EXISTING.get(item["id"]) if mp3.exists() else None
        if reused is not None:
            cache.write_text(json.dumps({"signature": signature, "parts": reused}))
            return {"id": item["id"], "parts": reused}
        work = Path("/tmp/narration-pieces") / item["id"]
        work.mkdir(parents=True, exist_ok=True)
        wavs: list[Path] = []
        grouped: dict = {}
        cursor = 0.0
        for index, part in enumerate(parts):
            raw, words = await speak(part["text"], part["voice"], part.get("rate", "+0%"), part.get("pitch", "+0Hz"))
            raw_path = work / f"{index}.raw.mp3"
            wav_path = work / f"{index}.wav"
            raw_path.write_bytes(raw)
            run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_path), "-ac", "1", "-ar", "24000", str(wav_path)])
            timed = shift(highlight_slice(part, align_tokens(part["text"], words)), cursor)
            key = part["key"]
            if key == "option":
                grouped.setdefault("options", []).append(timed)
            else:
                grouped.setdefault(key, []).extend(timed)
            cursor += duration_ms(wav_path)
            wavs.append(wav_path)
            pause = int(part.get("pauseAfterMs") or 0)
            if pause and index < len(parts) - 1:
                gap = work / f"{index}.gap.wav"
                silence(pause, Path("/tmp/narration-cache") / f"gap-{pause}.wav")
                gap.write_bytes((Path("/tmp/narration-cache") / f"gap-{pause}.wav").read_bytes())
                wavs.append(gap)
                cursor += pause
        list_file = work / "list.txt"
        list_file.write_text("".join(f"file '{path}'\n" for path in wavs))
        run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(list_file), "-ac", "1", "-ar", "24000", "-b:a", "24k", str(mp3)])
        cache.write_text(json.dumps({"signature": signature, "parts": grouped}))
        print(f"saved {item['id']}", flush=True)
        return {"id": item["id"], "parts": grouped}


def write_index(rows: list[dict]) -> None:
    lines = [
        "/** Generated by scripts/generate-audio.mjs. Do not edit by hand. */",
        "export type NarrationWord = { t: string; s: number; e: number };",
        "export type NarrationClip = { title?: NarrationWord[]; body?: NarrationWord[]; example?: NarrationWord[]; prompt?: NarrationWord[]; options?: NarrationWord[][]; feedback?: NarrationWord[] };",
        "export const narrationFiles: Record<string, number> = {",
    ]
    for row in rows:
        lines.append(f'  "{row["id"]}": require("./files/{row["id"]}.mp3"),')
    lines += ["};", "export const narration: Record<string, NarrationClip> = {"]
    for row in rows:
        lines.append(f'  "{row["id"]}": {json.dumps(row["parts"], ensure_ascii=False)},')
    lines += ["};", ""]
    (ROOT / "src/sage/narration/index.ts").write_text("\n".join(lines))


async def main() -> None:
    catalog = json.loads(Path(sys.argv[1]).read_text())
    FILES.mkdir(parents=True, exist_ok=True)
    pending = list(catalog)
    done: list[dict] = []
    for round_index in range(5):
        if not pending:
            break
        sem = asyncio.Semaphore(2)
        results = await asyncio.gather(*(one(item, sem) for item in pending), return_exceptions=True)
        next_pending = []
        for item, result in zip(pending, results):
            if isinstance(result, Exception):
                print(f"retry {item['id']}: {result}", flush=True)
                next_pending.append(item)
            else:
                done.append(result)
        pending = next_pending
        print(f"round {round_index + 1} done {len(done)} left {len(pending)}", flush=True)
        if pending:
            await asyncio.sleep(2)
    if pending:
        raise SystemExit(f"still failed: {', '.join(item['id'] for item in pending[:12])}")
    done.sort(key=lambda row: row["id"])
    write_index(done)
    total = sum((FILES / f"{row['id']}.mp3").stat().st_size for row in done)
    print(f"clips {len(done)} bytes {total}")


if __name__ == "__main__":
    asyncio.run(main())
