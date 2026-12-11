---
kind: upgrade-guide
description: "PTC programs calling an undeclared tool name now reject with the namespace error class and the callable list instead of a raw TypeError."
---

# PTC unknown tool rejection

English | [中文](guide.zh.md)

## Change

In `dsh-ptc-runtime-node`, calling a name that a binding namespace does not declare (for example `tools.get_plot_details` inside `run_agri_analysis` when that tool is not a script binding) previously read as `undefined` and failed at the call site with `TypeError: tools.<name> is not a function`. The call now rejects with the namespace's declared rejection class (`ToolCallError` with `toolName` for PTC tools), and the message lists the callable names: `unknown tool "<name>"; callable tools in this program: <sorted names>`. The rejection never reaches the host and consumes no dispatch budget. Unknown `then`, `toJSON`, `constructor`, `toString`, `valueOf`, and symbol properties still read as undefined, so promise assimilation, JSON serialization, and inspection of the namespace object are unchanged.

## Migration

1. Catch unbound-name failures like any failed binding call: `try { await tools.<name>(args) } catch (e) { /* e.toolName names the request; e.message lists the callable names */ }`.
2. Replace presence checks such as `typeof tools.<name> === 'undefined'` with a call inside `try/catch`; an undeclared name now reads as a function that rejects when called.
3. When a program needs a catalog tool that is not a script binding, call it as a separate tool call outside the program; the rejection message lists the names the program can call.
4. Confirm by running a program that calls an undeclared name and checking that the failure message contains `unknown tool` and the callable list instead of `is not a function`.
