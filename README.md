# 10秒英语口语生存训练 H5 Demo

手机端优先的 H5 demo：点击开始后才抽题 → AI 生成生活化微场景 → TTS 朗读题目 → 3 秒准备 → 10 秒 WAV 录音 → OpenRouter 或 OpenAI-compatible API 中转站的多模态模型听音频并给出克制反馈。

## 当前交互

- 首页不展示题目、语块或答案。
- “随机抽题”是 checkbox：
  - 勾选：在所选范围内随机抽。
  - 取消：在所选范围内顺序练下一题。
- “抽题范围”可选：
  - 自由随机：全部 Units。
  - 只从某个 Unit 抽题，例如 Unit 4。
- 用户上次选择的随机模式、Unit 范围、难度会自动记住。
- 页面不再暴露 Key 或 Model 配置入口；全部走服务端环境变量。
- 线上可用一个共享访问口令做最轻量用户机制，避免爬虫或陌生人直接消耗模型额度。

## 设计原则

来自 `英语口语韵律分析.html` 中第二个方向的修正方案：

- 保留 **3 秒高压 + 10 秒短输出**，模拟真实对话反应。
- 不提供完整 Reference、不做 Diff，避免“完美答案”造成语言自卑。
- 反馈只看：Goal Check、Fluency Check、The ONE Upgrade、Muscle & Habit Whisper。
- 任务数据从 `Colloquial English - 1 ...pdf` 的单元目标和对话场景整理成 52 个可训练任务。

## 本地运行

`.env` 支持自动读取：

```bash
OPENROUTER_API_KEY=sk-or-xxx
# 可选
LLM_API_ENDPOINT_URL=https://openrouter.ai/api/v1/chat/completions
OPENROUTER_SCENE_MODEL=google/gemini-2.5-flash
OPENROUTER_AUDIO_MODEL=google/gemini-2.5-flash
```

如果要切到灵芽 API 这类 OpenAI-compatible 中转站，把 `.env` 改成：

```bash
LLM_API_ENDPOINT_URL=https://你的灵芽API地址/v1/chat/completions
LLM_API_KEY=sk-xxx
# 可选：如果中转站要求不同模型名
LLM_SCENE_MODEL=google/gemini-2.5-flash
LLM_AUDIO_MODEL=google/gemini-2.5-flash
```

`LLM_API_ENDPOINT_URL` 也可以只填 base url，例如 `https://xxx/v1` 或 `https://xxx`；程序会自动补成 `/chat/completions` 或 `/v1/chat/completions`。不填时默认使用 `https://openrouter.ai/api/v1/chat/completions`。

题目朗读 TTS 推荐直接走火山引擎语音合成大模型（不再依赖灵芽中转）：

```bash
TTS_PROVIDER=volcengine
VOLCENGINE_TTS_API_KEY=你的火山语音合成 API Key
VOLCENGINE_TTS_RESOURCE_ID=seed-tts-2.0
TTS_VOICE=zh_female_vv_uranus_bigtts
TTS_RESPONSE_FORMAT=mp3
# 可选
TTS_SPEED=1.0
TTS_VOLUME=1.0
TTS_PITCH=1.0
```

如果仍想使用 OpenAI-compatible TTS，则设 `TTS_PROVIDER=openai`。此时默认会从聊天 endpoint 推导：

```text
https://xxx/v1/chat/completions -> https://xxx/v1/audio/speech
```

也可以单独配置：

```bash
TTS_PROVIDER=openai
TTS_API_ENDPOINT_URL=https://api.example.com/v1/audio/speech
TTS_API_KEY=sk-xxx
TTS_MODEL=seed-tts-1.1
TTS_VOICE=zh_female_vv_uranus_bigtts
TTS_RESPONSE_FORMAT=mp3
```

录音评估现在默认采用更稳的两步链路：

```text
录音音频 -> STT 转写 -> 文本反馈
```

这样可以避免聊天模型没有真正收到音频时，根据题目上下文“脑补”一段 transcript。STT 默认从聊天 endpoint 推导：

```text
https://xxx/v1/chat/completions -> https://xxx/v1/audio/transcriptions
```

也可以单独配置：

```bash
STT_API_ENDPOINT_URL=https://api.lingyaai.cn/v1/audio/transcriptions
STT_API_KEY=sk-xxx
STT_MODEL=whisper-1
```

启动：

```bash
npm start
# http://localhost:3000
```

局域网手机测试麦克风需要 HTTPS secure context，可以启动开发 HTTPS 服务：

```bash
npm run dev:https
```

服务会自动生成开发证书，并打印局域网地址，例如：

```text
LAN:   https://192.168.1.23:3443
```

手机访问该地址。注意：手机浏览器需要信任这个开发证书，否则麦克风权限可能不可用。证书文件默认在：

```text
.cert/localhost-cert.pem
```

也可以使用你自己的证书：

```bash
HTTPS=1 \
HOST=0.0.0.0 \
PORT=3443 \
HTTPS_KEY_FILE=/path/to/key.pem \
HTTPS_CERT_FILE=/path/to/cert.pem \
npm start
```

## Vercel 部署

项目已包含 Vercel serverless API：

```text
api/config.js
api/tasks.js
api/auth.js
api/scene.js
api/tts.js
api/evaluate.js
vercel.json
```

部署时在 Vercel Project Settings → Environment Variables 添加：

```text
OPENROUTER_API_KEY=sk-or-xxx
```

强烈建议线上同时设置访问口令：

```text
APP_ACCESS_CODE=换成只发给受邀用户的口令
APP_AUTH_SECRET=换成一串随机长密钥
```

设置 `APP_ACCESS_CODE` 后，用户首次进入会看到口令页；只有解锁后的浏览器才可以调用会消耗额度的 `/api/scene`、`/api/tts`、`/api/evaluate`。登录态默认 7 天，可用 `ACCESS_TOKEN_TTL_SECONDS` 调整。

可选：

```text
LLM_API_ENDPOINT_URL=https://openrouter.ai/api/v1/chat/completions
LLM_API_KEY=sk-xxx
LLM_SCENE_MODEL=google/gemini-2.5-flash
LLM_AUDIO_MODEL=google/gemini-2.5-flash
TTS_PROVIDER=volcengine
VOLCENGINE_TTS_API_KEY=your_api_key
VOLCENGINE_TTS_RESOURCE_ID=seed-tts-2.0
TTS_VOICE=zh_female_vv_uranus_bigtts
TTS_RESPONSE_FORMAT=mp3
STT_API_ENDPOINT_URL=https://api.lingyaai.cn/v1/audio/transcriptions
STT_API_KEY=sk-xxx
STT_MODEL=whisper-1
OPENROUTER_SCENE_MODEL=google/gemini-2.5-flash
OPENROUTER_AUDIO_MODEL=google/gemini-2.5-flash
APP_PUBLIC_URL=https://your-domain.vercel.app
```

> 如果评估时报模型不支持音频，请把 `LLM_AUDIO_MODEL` / `OPENROUTER_AUDIO_MODEL` 换成当前 endpoint 支持 audio input 的多模态模型。

## 文件结构

```text
server.js          # 本地 Node 静态服务 + API 转发
lib/core.js        # API 核心逻辑，供本地和 Vercel 共用
api/*.js           # Vercel serverless functions
public/index.html  # 手机端 H5 页面
public/app.js      # 录音、倒计时、抽题设置、接口交互
public/styles.css  # 移动端样式
data/tasks.js      # 52 个训练任务
```
