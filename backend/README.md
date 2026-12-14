# 기찾이 웹사이트

backend/run.cmd를 실행하고 http://127.0.0.1:8000 으로 접속합니다. 창을 닫으면 종료됩니다. HTML 파일을 직접 열면 API가 연결되지 않습니다.

새 PC에서는 backend에서 uv venv --python 3.12 후 uv pip install -r requirements.txt 로 준비하세요.

app.py가 frontend와 뉴스 API, main.py의 인증 API를 함께 제공합니다. news_cli.py는 터미널 도구입니다.
회원 정보와 비밀번호 해시는 기사와 같은 SQLite 파일의 users 테이블에 보관합니다. gichati.db는 공개하거나 Git에 올리지 마세요. 세션은 서버 재시작 시 종료됩니다.
저장한 기사는 gichati.db에 저장됩니다. 비회원과 각 계정의 저장 목록은 별개입니다.
뉴스 검색에는 인터넷이 필요합니다. 질문에서 검색어를 고르고 기사에서 핵심 문장 세 개를 선택하는 작업은 이 PC의 Qwen3 1.7B 모델에서 실행됩니다.

## 다른 PC에서 로컬 AI 준비하기

백엔드 가상 환경을 준비한 뒤, PowerShell에서 아래 명령을 처음 한 번 실행합니다.

```powershell
.\.venv\Scripts\python.exe scripts\setup_local_ai.py
```

공개 모델과 Windows용 실행 파일을 내려받고 파일의 SHA-256을 확인합니다. 다운로드 용량은 약 1.3GB입니다.
설치가 끝나면 run.cmd를 실행합니다. 로컬 AI와 웹사이트가 함께 실행됩니다.
로컬 AI 실행에 실패하거나 요약 근거를 확인하지 못하면 키워드 검색과 원문 발췌를 이용할 수 있습니다.
