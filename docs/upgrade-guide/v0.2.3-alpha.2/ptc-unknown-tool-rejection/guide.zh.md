---
kind: upgrade-guide
description: "PTC 程序调用未声明的工具名时，现在以命名空间错误类和可调用名称列表拒绝，不再抛出原始 TypeError。"
---

# PTC 未知工具拒绝

[English](guide.md) | 中文

## 变更

在 `dsh-ptc-runtime-node` 中，调用绑定命名空间未声明的名称（例如 `run_agri_analysis` 中调用并非脚本绑定的 `tools.get_plot_details`）过去读取为 `undefined`，并在调用处抛出 `TypeError: tools.<name> is not a function`。现在该调用以命名空间声明的拒绝类拒绝（PTC 工具为带 `toolName` 的 `ToolCallError`），消息列出可调用名称：`unknown tool "<name>"; callable tools in this program: <按字典序排列的名称>`。该拒绝不会到达宿主，也不占用派发预算。未知的 `then`、`toJSON`、`constructor`、`toString`、`valueOf` 与符号属性仍读取为 undefined，因此对命名空间对象的 Promise 同化、JSON 序列化与 inspect 行为不变。

## 迁移

1. 像处理任何失败的绑定调用一样捕获未绑定名称的失败：`try { await tools.<name>(args) } catch (e) { /* e.toolName 指出请求的名称；e.message 列出可调用名称 */ }`。
2. 将 `typeof tools.<name> === 'undefined'` 之类的存在性检查改为在 `try/catch` 中调用；未声明的名称现在读取为一个调用即拒绝的函数。
3. 程序需要并非脚本绑定的目录工具时，在程序之外作为独立工具调用；拒绝消息会列出程序内可调用的名称。
4. 运行一个调用未声明名称的程序，确认失败消息包含 `unknown tool` 与可调用列表，而不是 `is not a function`，即完成迁移。
