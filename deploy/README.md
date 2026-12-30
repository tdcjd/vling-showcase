# 展示版部署思路

本地运行：安装 Node.js、`npm ci`、复制环境变量模板、`npm run build`、`npm start`。
`node deploy/healthcheck.mjs` 验证服务存活。

原项目采用构建产物部署、反向代理、访问控制与定期数据库备份的流程。公开版仅提供本地运行和健康检查，**不绑定公网接口**；未提供实际云资源、域名、SSH 信息、生产备份任务配置或凭据。
生产部署应采用独立授权服务账号、HTTPS、独立密钥管理、最小权限、防止跨站请求及访问控制、SQLite 一致性备份和恢复演练。

Web Push 原始通用传输模块保留在 `server/web-push.ts`，可使用 `node deploy/vling-vapid-keygen.mjs` 生成自己的密钥（不要提交输出）。公开演示未接通推送订阅与后台任务，服务端推送配置接口明确返回 disabled。
