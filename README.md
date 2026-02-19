# SignForge

> 代码签署与验证工具 - 确保代码来源可信，防止恶意篡改

## 功能特性

- ✅ **自动签名** - 每次代码提交自动签名
- ✅ **签名验证** - 验证代码是否被篡改
- ✅ **原子回滚** - 发现问题一键回滚
- ✅ **审计日志** - 所有操作可追溯

## 安装

### 方式1: Python CLI

```bash
# 克隆仓库
git clone https://github.com/laybot/signforge.git
cd signforge

# 签名当前 commit
python core/signer.py sign

# 验证签名
python core/signer.py verify .signforge/<commit_hash>.sig
```

### 方式2: GitHub Action

```yaml
# .github/workflows/signforge.yml
name: SignForge

on: [push]

jobs:
  sign:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Sign Code
        uses: laybot/signforge@v1
        with:
          secret-key: ${{ secrets.SIGNFORGE_KEY }}
```

### 方式3: VS Code 插件

1. 在 VS Code 扩展市场搜索 "SignForge"
2. 点击安装
3. 打开命令面板 (Cmd+Shift+P)
4. 运行 "SignForge: Sign Current Commit"

## 使用说明

### 配置密钥

```bash
# 设置环境变量
export SIGNFORGE_KEY="your-secret-key"

# 或在 VS Code 设置中配置
{
  "signforge.secretKey": "your-secret-key"
}
```

### 签名操作

```bash
# 签名当前 commit
signforge sign

# 验证签名
signforge verify <commit_hash>

# 查看签名历史
signforge history
```

## 定价

| 版本 | 价格 | 功能 |
|------|------|------|
| **免费版** | $0 | 基础签名/验证 |
| **个人版** | $9.9/月 | 无限签名 + 7天日志 |
| **团队版** | $29/月 | 团队协作 + 30天日志 |
| **企业版** | $99/月 | 自定义规则 + 永久日志 |

## 项目结构

```
SignForge/
├── core/                 # 核心签名引擎
│   └── signer.py        # Python 实现
├── github-action/        # GitHub Action
│   ├── action.yml       # Action 定义
│   └── workflow-example.yml
├── vscode-extension/     # VS Code 插件
│   ├── package.json
│   └── src/
│       └── extension.ts
├── cli/                  # 命令行工具
├── docs/                 # 文档
└── README.md
```

## 开发进度

- [x] 核心签名引擎
- [x] GitHub Action
- [x] VS Code 插件基础
- [ ] 审计面板
- [ ] 用户系统
- [ ] 付费系统

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT License

---

**Created by laybot** 🤖
