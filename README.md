# AI Bookmark Manager

AI驱动的智能书签管理系统，让您的书签管理更加智能化和个性化。

## 🌟 主要特性

- **🤖 AI智能整理**: 使用通义千问API自动分类和整理书签
- **📱 截图识别**: 支持通过网页截图智能识别并添加书签
- **🎨 个性化界面**: 支持深色/浅色主题，自定义背景图片
- **🔍 智能搜索**: 全局搜索书签内容，支持多搜索引擎
- **📊 健康检查**: 自动检测失效链接，保持书签库健康
- **📥 导入导出**: 支持标准HTML书签格式的导入导出
- **🎯 拖拽排序**: 支持分类和书签的拖拽重新排序
- **⚡ 实时同步**: 前后端实时数据同步

## 🛠️ 技术栈

### 前端
- **Next.js 14** - React框架
- **TypeScript** - 类型安全
- **Tailwind CSS** - 样式框架
- **Lucide React** - 图标库
- **@dnd-kit** - 拖拽功能

### 后端
- **FastAPI** - Python Web框架
- **SQLAlchemy** - ORM
- **PostgreSQL** - 数据库
- **通义千问API** - AI能力
- **BeautifulSoup4** - 网页解析

### 部署
- **Docker & Docker Compose** - 容器化部署
- **PostgreSQL** - 数据持久化

## 🚀 快速开始

### 使用Docker Compose（推荐）

1. 克隆项目
```bash
git clone https://github.com/your-username/ai-bookmark-manager.git
cd ai-bookmark-manager
```

2. 配置环境变量
```bash
cp .env.example .env
# 编辑 .env 文件，添加你的通义千问API密钥
```

3. 启动服务
```bash
docker-compose up -d
```

4. 访问应用
- 前端: http://localhost:3000
- 后端API: http://localhost:8000
- API文档: http://localhost:8000/docs

### 本地开发

#### 后端设置
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### 前端设置
```bash
cd frontend
npm install
npm run dev
```

## 📝 环境变量配置

创建 `.env` 文件并配置以下变量：

```env
# 通义千问API密钥（必需）
DASHSCOPE_API_KEY=your_dashscope_api_key_here

# 数据库配置（Docker环境下自动配置）
DATABASE_URL=postgresql://user:password@localhost:5432/ai_bookmark_manager_db
```

## 🎯 主要功能

### AI智能整理
- 自动分析书签内容和URL
- 智能分类到合适的分组
- 支持严格模式（仅使用现有分类）
- 支持全量重新整理

### AI智能优化
- 自动补全分组描述
- 智能生成书签描述
- 优化过长的书签标题

### 截图识别添加
- 上传网页截图
- AI识别页面内容
- 自动提取标题、URL和描述
- 智能推荐分类

### 健康检查
- 批量检测书签链接有效性
- 标记失效链接
- 提供修复建议

## 🤝 贡献

欢迎提交Issue和Pull Request来帮助改进项目！

## 📄 许可证

MIT License

## 🙏 致谢

- [通义千问](https://dashscope.aliyun.com/) - 提供AI能力支持
- [Next.js](https://nextjs.org/) - 优秀的React框架
- [FastAPI](https://fastapi.tiangolo.com/) - 现代化的Python Web框架