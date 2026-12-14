"""Run the website and automatically manage the local model process."""
import os
from pathlib import Path
import subprocess
import time

import requests
import uvicorn

from news_analyzer import MODEL_NAME, MODEL_PORT, MODEL_URL

ROOT = Path(__file__).resolve().parent / ".local-ai"
SERVER = ROOT / "runtime" / "llama-server.exe"
MODEL = ROOT / "Qwen_Qwen3-1.7B-Q4_K_M.gguf"


def is_model_ready():
    try:
        with requests.Session() as session:
            session.trust_env = False
            health = session.get(f"{MODEL_URL}/health", timeout=1)
            if not health.ok:
                return False
            response = session.get(f"{MODEL_URL}/v1/models", timeout=1)
            return response.ok and any(item.get("id") == MODEL_NAME for item in response.json()["data"])
    except (requests.RequestException, ValueError, KeyError, TypeError):
        return False


def launch_model(log):
    if is_model_ready():
        print("로컬 AI가 이미 실행 중입니다.", flush=True)
        return None
    if not SERVER.is_file() or not MODEL.is_file():
        print("로컬 AI 설치 파일을 찾을 수 없어 기본 검색과 원문 발췌를 사용합니다.", flush=True)
        return None
    command = [
        str(SERVER), "--model", MODEL.name, "--alias", MODEL_NAME,
        "--host", "127.0.0.1", "--port", str(MODEL_PORT),
        "--threads", str(min(4, os.cpu_count() or 2)), "--ctx-size", "4096",
        "--parallel", "1", "--n-gpu-layers", "0", "--no-ui",
    ]
    try:
        process = subprocess.Popen(command, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
    except OSError as exc:
        print(f"로컬 AI를 시작하지 못해 기본 기능을 사용합니다. ({exc})", flush=True)
        return None

    try:
        print("로컬 AI를 시작하고 있습니다…", flush=True)
        deadline = time.monotonic() + 75
        while time.monotonic() < deadline and process.poll() is None:
            if is_model_ready():
                print("로컬 AI 준비 완료.", flush=True)
                return process
            time.sleep(0.4)
    except BaseException:
        stop_model(process)
        raise
    stop_model(process)
    print("로컬 AI를 시작하지 못해 기본 기능을 사용합니다. .local-ai/server.log를 확인하세요.", flush=True)
    return None


def stop_model(process):
    if process and process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


if __name__ == "__main__":
    ROOT.mkdir(exist_ok=True)
    with (ROOT / "server.log").open("ab") as log:
        model_process = launch_model(log)
    try:
        uvicorn.run("app:app", host="127.0.0.1", port=8000)
    finally:
        stop_model(model_process)

