# V灵（Vling） / Showcase

**基于大模型的沉浸式多角色 AI 交互 Web 应用**

面向技术面试与架构交流的独立展示版 · TypeScript 全栈 · AI 流式交互 · SQLite

[快速开始](#quick-start) · [工程亮点](#engineering) · [系统架构](#architecture) · [界面展示](#screenshots) · [测试](#validation)

> 本仓库源于 V灵 V2.6 原项目（2026-12-27），专门为求职展示导出。真实角色设定、核心 Prompt、个人会话、云端凭据及生产配置均不公开。展示版是可运行的精简示例，不是完整产品或对外生产服务。

## 项目背景

长周期 AI 角色交互不同于普通问答：每轮回复需要考虑角色人格版本、会话历史、所属世界、已有状态及记忆来源，同时控制模型调用成本与界面重绘。V灵将这些问题拆解为前端交互、领域数据契约、模型网关、SQLite 持久化和后台服务边界，形成从开发、调试到云端部署的完整工程实践。

原项目围绕单用户、多角色、多世界进行设计。公开版提供两位全新虚构演示角色及其独立世界，以最小但真实的端到端链路展示设计；无需 API Key 即可体验本地模拟流式回复。

<a id="engineering"></a>

## 核心亮点与工程实践

| 工程问题 | 真实原项目设计（V2.6） | 本仓库展示内容 |
|---|---|---|
| 多角色与上下文隔离 | 角色档案版本、会话/世界/活动分支隔离；世界 ID 全链路传递 | 两个独立角色与世界、固定示例档案；上下文构造和会话隔离实测 |
| 大模型流式交互 | OpenAI 兼容模型网关，SSE 增量解析、请求取消、超时、上游错误映射、使用量读取 | 保留通用 SSE 传输模块、端到端模拟流；显式配置可调用真实模型 |
| 上下文成本与一致性 | 静态档案前缀、动态状态与记忆分层、历史 Token 预算、V2.6 消除重复序列化 | 简化的历史长度预算与版本化占位 Prompt，不公开调优策略 |
| 持久化与恢复 | Node SQLite、WAL、FTS5、顺序迁移、多领域存储、运行状态 KV | 保留通用初始迁移、KV 迁移及存储实现；演示 SQLite 事务及中断恢复 |
| 响应式 UI 与性能 | React 组件拆分及 memo，减少流式重绘，桌面/移动 PWA | 简化响应式界面、角色切换、增量消息、可中止请求、安全 Markdown |
| 世界时间与记忆 | 世界时钟、状态事件、世界日志、快照和非破坏性分支回溯；混合语义与关键词检索 | 保留公共数据契约、时钟计算；核心记忆与分支策略仅展示接口 |
| Web Push 与后台任务 | VAPID / Web Push、离线生活引擎、主动消息、Token 预算及定时任务 | 保留通用加密传输、密钥生成工具与 Service Worker 骨架，推送链路默认禁用 |
| 交付与运维 | 云服务器部署、健康巡检、反向代理、热备与恢复 | 本地构建、健康检查、通用部署说明；未携带原部署资源与凭据 |

### V2.5 → V2.6 的工程演进

- **模块化**：原项目将单体 HTTP 处理拆成六个领域路由，前端将输入框、消息项与侧栏分离。
- **一致性**：会话、角色、世界、分支使用明确的作用域；修正默认世界指针导致的数据混入。
- **请求效率**：将静态与动态上下文分离，减少重复序列化，保持稳定的模型消息前缀。
- **可恢复性**：SQLite 事务保护关键写入，运行期 KV 持久化，生成中断后能识别未完成消息。

这些是通过源码与更新说明核对的原项目实践；公开演示只保留上表所列范围，不宣称完整实现私有能力。

<a id="architecture"></a>

## 技术栈与系统架构

| 分层 | 技术 |
|---|---|
| Web | React 19、TypeScript、Vite、响应式 CSS、Service Worker |
| API | Node.js 原生 HTTP、TypeScript、JSON / Server-Sent Events (SSE) |
| AI | OpenAI 兼容模型协议（含 DeepSeek 适配器）、可替换 ModelGateway、本地 Mock |
| 数据 | Node.js SQLite、WAL、事务、SQL migration、运行状态 KV；原版另含 FTS5 |
| 交付 | npm、Node.js 24、Vite、健康检查、原项目云端反向代理及备份方案 |
| 测试 | Node.js Test Runner、HTTP 集成测试、TypeScript 类型检查 |

```mermaid
flowchart LR
    UI["React / 响应式 UI"] <-->|"JSON + SSE"| API["Node HTTP / 路由层"]
    API --> CHAT["会话与上下文服务"]
    CHAT --> PROMPT["版本化角色占位 Prompt"]
    CHAT --> STORE["SQLite / WAL / Migration"]
    CHAT --> GW["ModelGateway"]
    GW --> MOCK["本地 Mock - 默认"]
    GW -. "显式配置" .-> LLM["OpenAI 兼容模型"]
    API -. "契约" .-> WORLD["世界时间 / 日志 / 分支 / 记忆"]
    WORLD -. "私有算法未公开" .-> STORE
    PUSH["Web Push 传输示例"] -. "未启用订阅" .-> SW["PWA Service Worker"]
```

实线为展示版已接通的核心链路，虚线表示可选配置或公开版接口边界。原项目含更多自主生活、长期记忆、时间回溯和群聊逻辑，未在本仓库发布。

### 一轮对话的执行路径

1. Web 客户端按已选择角色请求会话，服务端解析独立作用域（角色、世界、会话、分支）。
2. SQLite 事务写入用户消息与待生成的助手消息，防止同一会话并发生成。
3. 读取该会话已完成的历史记录、示例档案并构造受限上下文。
4. 模型网关通过异步迭代器返回增量文本，API 使用 SSE 转发，前端更新消息组件。
5. 增量持久化与最终状态更新；中断时保留已生成内容。

## 目录结构

```text
server/
  index.ts                 # Node 服务入口与本地访问控制
  demo-gateway.ts          # Mock / 真实模型选择
  deepseek.ts              # 通用 SSE 网关（保留的原项目模块）
  routes/                  # 会话、流式对话领域路由
  db/                      # SQLite、迁移、运行状态 KV
shared/
  persona.ts               # 新编写的占位 Prompt 和上下文拼装
  profiles.ts              # 原项目档案版本契约
  showcase.ts              # 公开演示、世界与记忆服务接口
  world-clock.ts           # 原项目通用时间计算
  timeline.ts, world-log.ts # 原项目公共类型
web/
  App.tsx                  # 精简 React UI
  components/              # 消息项
  chat-api.ts              # SSE 客户端
  public/                  # 中性图标、PWA 骨架
deploy/                    # 健康检查、VAPID 生成及部署说明
test/                      # 单元与 HTTP 集成测试
docs/images/               # 截图位置
```

<a id="quick-start"></a>

## 快速开始

要求 Node.js >= 24.14.0、npm。在项目根目录运行：

```bash
npm ci
cp .env.example .env
npm run build
npm start
```

Windows PowerShell 使用 `Copy-Item .env.example .env` 代替 `cp`。

打开 [http://127.0.0.1:4317](http://127.0.0.1:4317)。默认 Mock 模式下无需联网调用模型；发送消息、切换角色、重载网页可体验本地流式回复与持久化隔离。演示数据库由程序在 `data/showcase.sqlite` 创建，不随仓库发布。

### 可选：接入真实模型

仅在你愿意将演示输入发送至指定模型服务时，在本机 `.env` 中设置：

```dotenv
VLING_MODEL_MODE=live
DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

填写自己的凭据并重启；请依据实际服务选择模型名。真实调用可能产生费用，API Key 仅保存在服务器环境，不返回前端。不要输入私人信息；本次交付未测试付费模型调用。展示服务仅监听 loopback，不应直接暴露公网。

<a id="screenshots"></a>

## 界面展示

下方图片均为**待替换的截图占位图**，不是产品实拍；后续补图请使用虚构角色与合成消息，不展示模型密钥或私人记录。

| 桌面端对话 | 移动端对话 |
|---|---|
| ![桌面端对话截图待补](docs/images/desktop-chat.svg) | ![移动端对话截图待补](docs/images/mobile-chat.svg) |

| 角色切换 | 世界与状态面板（原项目脱敏截图待补） |
|---|---|
| ![角色切换截图待补](docs/images/role-switch.svg) | ![世界状态截图待补](docs/images/world-state.svg) |

见 [图片补充指南](docs/images/README.md)。

<a id="validation"></a>

## 验证与测试

```bash
npm run typecheck
npm run build
npm test
node deploy/healthcheck.mjs
```

本次导出环境：Node.js 24；类型检查、生产构建及 **9 项自动化测试通过**。集成测试使用临时数据库与本地 Mock，覆盖 HTTP 接口、SSE start/delta/finish、会话隔离、SQLite 写入、关闭的推送接口与跨源拒绝。真实模型及浏览器端到端尚未实测通过；完整原项目测试结果不能直接视作公开版测试结果。

## 公开范围与安全声明

- 求职展示与架构交流用途；未附开源许可证，避免在未确定授权方式前误授使用许可。
- 所有公开角色和演示消息均为虚构样例。核心角色资产、精细 Prompt、真实世界设定、记忆排序、离线生活策略及私人数据不在本仓库。
- 线上服务器地址、域名、账号、真实凭据、数据库及运行时目录未包含；`.env.example` 仅为模板。
- 展示版不是多租户、互联网公开部署的生产系统。若需部署，应补齐访问控制、推送订阅权限、数据保留与防滥用策略。
- 如发现潜在隐私或安全问题，请通过私下渠道反馈，勿将敏感内容粘贴进公开 Issue。

