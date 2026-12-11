---
kind: upgrade-guide
description: "The Web standard agent preset no longer exposes the workflow tool."
---

# Web standard preset drops the workflow tool

English | [中文](guide.zh.md)

## Change

The shipped `standard` agent preset no longer mounts `workflow-ptc` or `tool-workflow`. The `workflow` tool and its prompt section are absent from the standard preset's model-visible catalog. The `cordis`, `ptc`, headless, and custom presets that declare those rows are unchanged. A standard-preset session that relied on the model starting a workflow loses that capability.

## Migration

1. If the session needs workflows, select the `cordis` preset, or add both rows to your own preset's plugin list:

   ```yaml
   - id: workflow-ptc
     name: '@deepseek-ai/dsh-workflow-ptc'
     config:
       provider: spawn
   - id: tool-workflow
     name: '@deepseek-ai/dsh-tool-workflow'
   ```

2. Confirm the migration by inspecting the assembled tool catalog or the first `request/header`. `workflow` is present only when those rows are mounted.
3. If the session does not need workflows, no action is required; the model sees a smaller tool catalog.