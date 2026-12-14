"""Install the pinned CPU runtime and Qwen model inside backend/.local-ai."""
import concurrent.futures
import hashlib
from pathlib import Path
import time
import zipfile

import requests

ROOT = Path(__file__).resolve().parents[1] / ".local-ai"
RUNTIME_VERSION = "b13171"
RUNTIME_ARCHIVE = f"llama-{RUNTIME_VERSION}-bin-win-cpu-x64.zip"
RUNTIME_URL = f"https://github.com/ggml-org/llama.cpp/releases/download/{RUNTIME_VERSION}/{RUNTIME_ARCHIVE}"
RUNTIME_SHA = "5d91f747a77f5418ba825ec7f6b7a51c31fdbada720a51ad6ba3c3982525fbef"
MODEL_NAME = "Qwen_Qwen3-1.7B-Q4_K_M.gguf"
MODEL_URL = f"https://huggingface.co/bartowski/Qwen_Qwen3-1.7B-GGUF/resolve/main/{MODEL_NAME}"
MODEL_SHA = "72c5c3cb38fa32d5256e2fe30d03e7a64c6c79e668ad84057e3bd66e250b24fb"

def download(url, path, expected):
    if path.exists():
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() == expected:
                print(f"Ready: {path.name}", flush=True)
                return
    partial = path.with_suffix(path.suffix + ".partial")
    for attempt in range(3):
        try:
            with requests.get(url, params={"download": "true", "fetch": time.time_ns()},
                              stream=True, timeout=(15, 45)) as response:
                response.raise_for_status()
                digest = hashlib.sha256()
                received = 0
                checkpoint = 100 * 1024 * 1024
                with partial.open("wb") as file:
                    for chunk in response.iter_content(1024 * 1024):
                        file.write(chunk)
                        digest.update(chunk)
                        received += len(chunk)
                        if received >= checkpoint:
                            print(f"{path.name}: {received // (1024 * 1024)} MiB", flush=True)
                            checkpoint += 100 * 1024 * 1024
                if digest.hexdigest() != expected:
                    raise RuntimeError(f"SHA-256 mismatch: {path.name}")
                partial.replace(path)
                print(f"Verified: {path.name}", flush=True)
                return
        except requests.RequestException as exc:
            if attempt == 2:
                raise RuntimeError(f"Download failed for {path.name}") from exc
            time.sleep(2 ** attempt)
        finally:
            partial.unlink(missing_ok=True)

def install_runtime():
    archive = ROOT / RUNTIME_ARCHIVE
    download(RUNTIME_URL, archive, RUNTIME_SHA)
    runtime = ROOT / "runtime"
    with zipfile.ZipFile(archive) as bundle:
        for info in bundle.infolist():
            target = (runtime / info.filename).resolve()
            if not target.is_relative_to(runtime.resolve()):
                raise RuntimeError("Invalid archive path")
        bundle.extractall(runtime)
    if not (runtime / "llama-server.exe").is_file():
        raise RuntimeError("llama-server.exe is missing")

if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        runtime = pool.submit(install_runtime)
        model = pool.submit(download, MODEL_URL, ROOT / MODEL_NAME, MODEL_SHA)
        runtime.result()
        model.result()

