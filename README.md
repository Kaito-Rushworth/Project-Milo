# Project Milo

Milo is a local AI chat workspace. It streams replies, keeps conversations searchable in your browser, and lets you branch from an earlier message or regenerate a reply in a separate chat.

## Run on Windows

With Node.js 22.9 or later, run this from the Project Milo folder in PowerShell.

```powershell
npm start
```

Open [Milo](http://127.0.0.1:3000/). With no provider or API key configured, the app starts in demo mode with scripted replies. It has no npm package dependencies.

## Enable model-generated replies

### Local AI with Ollama

Install [Ollama](https://ollama.com/download/windows), then download the local model with `ollama pull qwen3:4b-instruct`. This model download is about 2.5 GB. In `.env`, set `AI_PROVIDER=ollama` and `OLLAMA_MODEL=qwen3:4b-instruct`. Run `npm start` to start Milo. It also starts Ollama when needed, using the command on PATH or the portable runtime in `%LOCALAPPDATA%\Milo\Ollama`. You can set `OLLAMA_EXECUTABLE` to another executable path.

Local replies run on your computer with no API key or per-message fee. Auto selects Chat or Deep think. Web research requires the OpenAI provider. Local context is limited to roughly 5 KB of recent UTF-8 message text in Chat and 10 KB in Deep think, with complete older pairs omitted when necessary. Attach smaller excerpts if a message exceeds that limit. The transcript retains older turns, and Milo marks replies when older context was omitted. First replies can take longer while the model loads. [Ollama chat API](https://docs.ollama.com/api/chat)

### OpenAI

Set `AI_PROVIDER=openai` to enable the OpenAI connection.

```powershell
Copy-Item .env.example .env
notepad .env
```

Set `OPENAI_API_KEY` in `.env`, save the file, and restart with `npm start`. The default model is `gpt-5.6-terra`. Set `OPENAI_MODEL` to use another Responses API model available to your account. Research requires a model that supports the web search tool. OpenAI API usage is billed to the API account. [OpenAI model documentation](https://developers.openai.com/api/docs/models/gpt-5.6-terra)

## Use the workspace

- **Auto** is the default for new conversations. Local rules select Research for current-information keywords, Deep think for complex prompts or attachments, and Chat for everyday questions. You can choose a mode yourself if Auto misclassifies a question.
- **Chat** uses `OPENAI_MODEL` (default `gpt-5.6-terra`) with reduced reasoning for faster replies. **Deep think** and **Research** use `OPENAI_DEEP_MODEL` (default `gpt-5.6-sol`). Deep think uses high reasoning effort. Research enables web search and adds clickable citations. The stronger model and web search may increase API costs and take longer. Set `OPENAI_DEEP_MODEL` to the same model as `OPENAI_MODEL` to use one model for every mode. Restart the server after changing these settings. [OpenAI web search documentation](https://developers.openai.com/api/docs/guides/tools-web-search)
- Attach or drop up to three UTF-8 text files per message, including CSV, Markdown, JSON, and source code. Each file can contain up to 24,000 characters.
- Press **Enter** to send, **Shift+Enter** for a new line, **Alt+N** for a new chat, and **Alt+K** to search saved chats. Use the conversation menu to rename, export to Markdown, or delete a chat.

The server listens only on `127.0.0.1`. The API key stays on the server. Your browser stores transcripts and attachment contents. The Ollama provider processes recent context locally. The OpenAI provider sends recent context to OpenAI when selected and configured. Older turns remain visible in the transcript as they fall out of the model’s context window. Clearing this site's browser storage removes its chat history.
