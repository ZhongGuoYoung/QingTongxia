---
kind: upgrade-guide
description: "Web standard 智能体预设不再暴露 workflow 工具。"
---

# Web standard 预设移除 workflow 工具

[English](guide.md) | 中文

## 变更

随附的 `standard` 智能体预设不再挂载 `workflow-ptc` 和 `tool-workflow`。`workflow` 工具及其提示词段从 standard 预设的模型可见目录中移除。声明了这两行的 `cordis`、`ptc`、headless 和自定义预设不受影响。依赖模型启动工作流的 standard 会话将失去该能力。

## 迁移

1. 如果会话需要工作流，切换到 `cordis` 预设，或在自己的预设插件列表中补回两行：

   ```yaml
   - id: workflow-ptc
     name: '@deepseek-ai/dsh-workflow-ptc'
     config:
       provider: spawn
   - id: tool-workflow
     name: '@deepseek-ai/dsh-tool-workflow'
   ```

2. 通过检查组装后的工具目录或首个 `request/header` 确认迁移结果。只有挂载了上述两行时，`workflow` 才会出现。
3. 如果会话不需要工作流，无需操作；模型看到的工具目录会更小。