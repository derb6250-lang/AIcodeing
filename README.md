# GLM AI 聊天机器人

基于 Flask（后端）+ HTML/CSS/JS/axios（前端）的 GLM（智谱）聊天机器人，支持流式打字机输出。

## 目录结构

```
deepseek-chatbot/
├── backend/
│   ├── app.py            # Flask 后端，代理 GLM 接口（SSE 流式）
│   └── requirements.txt
└── frontend/
    ├── index.html        # 页面结构
    ├── style.css         # 清爽样式
    └── app.js            # 交互逻辑（fetch 流式 + axios 健康检查）
```

## 运行步骤

1. 安装依赖（建议使用虚拟环境）：

```bash
cd backend
pip install -r requirements.txt
```

2. 启动后端：

```bash
python app.py
```

3. 打开浏览器访问：<http://127.0.0.1:5000>

即可开始对话。

## 配置说明

- **API Key**：默认写在 `backend/app.py` 中，也可通过环境变量覆盖：
  ```bash
  export GLM_API_KEY="你的key"   # Windows PowerShell: $env:GLM_API_KEY="你的key"
  ```
- **模型**：`app.py` 中 `MODEL` 默认为 `GLM-5.3-Flash`。模型代码区分大小写，若报模型不存在，请到智谱控制台核对准确代码。

## 注意事项

- **请勿把 API Key 提交到公开仓库或分享给他人**。该密钥目前是写死在代码里的，正式使用建议改用环境变量或配置文件并加入 `.gitignore`。
- 前端由 Flask 同源托管，`app.js` 中 `API_BASE` 留空即可。若单独双击打开 `index.html`，请把 `API_BASE` 改成 `http://127.0.0.1:5000`（已开启 CORS 支持）。
