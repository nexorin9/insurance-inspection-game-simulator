# 医保飞检威慑力博弈仿真系统 - Docker 构建文件
# 双阶段镜像：Python 仿真引擎 + Node.js 报告生成

# ===== 阶段1：Python 仿真依赖 =====
FROM python:3.11-slim AS python-deps

WORKDIR /app

# 安装 Python 依赖
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ===== 阶段2：Node.js 构建 =====
FROM python:3.11-slim AS node-deps

WORKDIR /app

# 安装 Node.js
RUN apt-get update && apt-get install -y curl \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 复制 package.json 并安装 Node 依赖
COPY package.json .
RUN npm install

# 构建 TypeScript
COPY tsconfig.json ./
COPY src/node tsconfig.json ../
RUN npm run build || true

# ===== 最终镜像 =====
FROM python:3.11-slim

WORKDIR /app

# 安装 Node.js 运行时代依赖
RUN apt-get update && apt-get install -y curl \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 复制 Python 依赖（阶段1）
COPY --from=python-deps /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages

# 复制项目源码
COPY . .

# 预构建 TypeScript（复用阶段2产物）
COPY --from=node-deps /app/dist ./dist

# 设置环境变量
ENV PYTHONPATH=/app
ENV NODE_PATH=/app/node_modules

# 默认命令：运行交互式 CLI
ENTRYPOINT ["node", "dist/index.js"]
CMD ["--help"]