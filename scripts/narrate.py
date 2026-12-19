"""One trusted speech process per film. Only narration strings cross this boundary."""
import json
import os
import pathlib
import re
import sys
import wave

import numpy as np

model = pathlib.Path(sys.argv[1])
if model.is_dir():
    import onnxruntime as ort
    ort.disable_telemetry_events()
    from kokoro_onnx import Kokoro

    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    session = ort.InferenceSession(str(model / "timed.onnx"), options, providers=["CPUExecutionProvider"])
    voice = Kokoro.from_session(session, str(model / "voices-v1.0.bin"))
    name = os.getenv("KOKORO_VOICE", "af_heart")

    def speak(text, speed):
        audio, rate, phones = voice.create_timed(
            text, name, speed=speed, lang="en-gb" if name.startswith("b") else "en-us",
            sentence_pause=0.18, clause_pause=0.055)
        return audio, rate, [p.end for p in phones if p.phoneme == " "]
else:
    from importlib.util import find_spec
    from piper_tts import PiperVoice

    voice = PiperVoice.load(model, include_alignments=find_spec("onnx") is not None)

    from piper_tts.config import SynthesisConfig

    def speak(text, speed):
        chunks, spaces = [], []
        rate = voice.config.sample_rate
        offset = 0
        for chunk in voice.synthesize(text, syn_config=SynthesisConfig(length_scale=1 / speed), include_alignments=True):
            cursor = offset
            if offset:
                spaces.append(offset / rate)
            for item in chunk.phoneme_alignments or ():
                cursor += int(item.num_samples)
                if item.phoneme == " ":
                    spaces.append(cursor / rate)
            chunks.append(chunk.audio_float_array)
            offset += len(chunks[-1])
        return np.concatenate(chunks), rate, spaces


# Expand speech only. Source, quoted cues, captions and their word indexes stay intact.
PRONOUNCE = {
    "groupcache": "group cash", "singleflight": "single flight",
    "Groupcache": "Group cash", "GroupCache": "Group cash",
    "GitHub": "Git Hub", "goroutine": "go routine", "goroutines": "go routines",
    "API": "A P I", "APIs": "A P I's", "HTTP": "H T T P", "HTTPS": "H T T P S",
    "LRU": "L R U", "RPC": "R P C", "CLI": "C L I", "URL": "U R L",
    "JSON": "Jason", "UTF-8": "U T F eight",
    "ReplicaSet": "replica set", "ReplicaSets": "replica sets", "maxSurge": "max surge",
    "maxUnavailable": "max unavailable", "deletionTimestamp": "deletion timestamp",
    "terminatingReplicas": "terminating replicas", "kubectl": "kube control",
    "WaitGroup": "wait group", "mutex": "mew tex", "TTL": "T T L",
}
TOKEN = re.compile(r"(?<![\w-])(" + "|".join(map(re.escape, PRONOUNCE)) + r")(?![\w-])")


def delivery(sentence, count):
    if sentence.endswith("?"):
        return 0.94, 0.48
    if count <= 4:
        return 0.92, 0.28
    if TOKEN.search(sentence) or re.search(r"\d", sentence):
        return 0.96, 0.19
    return (1.035 if count > 14 else 1.0), 0.13


# Measure sentence lengths even when normalization changes the number of words.
# Between matching word boundaries prefer the model's phoneme clock.
def record(index, text):
    starts, offset = [], 0
    with wave.open(f"{index}.wav", "wb") as out:
        gap = 0
        for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", text.strip()):
            words = sentence.split()
            spoken = [TOKEN.sub(lambda m: PRONOUNCE[m[0]], w) for w in words]
            speed, following = delivery(sentence, len(words))
            audio, rate, spaces = speak(" ".join(spoken), speed)
            if offset == 0:
                out.setparams((1, 2, rate, 0, "NONE", ""))
            else:
                pause = int(rate * gap)
                out.writeframes(bytes(2 * pause))
                offset += pause
            gap = following
            counts = [len(w.split()) for w in spoken]
            count = sum(counts)
            if len(spaces) == count - 1:
                clock = [0, *spaces]
                pos = 0
                for size in counts:
                    starts.append(offset / rate + clock[pos])
                    pos += size
            else:
                weights = [max(2, len(w)) for w in spoken]
                pos = 0
                for weight in weights:
                    starts.append((offset + len(audio) * pos / sum(weights)) / rate)
                    pos += weight
            pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2")
            out.writeframes(pcm.tobytes())
            offset += len(pcm)
    return {"speech": offset / rate, "starts": starts}


with open("narration.json", encoding="utf8") as script:
    result = [record(i, text) for i, text in enumerate(json.load(script))]
with open("timing.json", "w", encoding="utf8") as timings:
    json.dump(result, timings)
