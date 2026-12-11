# Eval Builder

Build an eval for anything, in three steps. Pick what to evaluate, build
the eval step by step, export the report.

## What it is

One self-contained static page (HTML + JS + data file). No installs, no
keys, no network. Answers stay in the browser (localStorage) and leave
only when the student downloads the report.

- Step 1: pick one of five targets (Model, Prompt, Single Agent, Multi
  Agents, Agent Harness). Each loads one minimal starter. The worked
  example is the Pronto agent, same as the hands-on lab.
- Step 2: three short moves. Who relies on it plus up to 3 failures,
  split the checks (code or judge, with four tests per check), set the
  rules before seeing scores.
- Step 3: the report, in the shape of a dataset report page (Overview,
  What it measures, How it was built, Coverage, Task format and
  grading). One Download button saves it as a single HTML file.

Every screen is short on purpose. Help is a click away: each section
has a "Why this matters" tip that expands.

## Files

- `index.html`: the page. Same look as the hands-on lab.
- `builder-data.js`: all content. Targets, starters, help tips, report
  copy. Edit this file to change content; `builder.js` never needs to
  change for a content edit.
- `builder.js`: page logic. State, rendering, report generation,
  download.

## Verify

Run the harness from the workspace root:

```
node ~/workspace/builder-verify-harness.js [default|edited]
```

It loads `builder-data.js` + `builder.js` in Node with DOM stubs, seeds
states, and asserts on the rendered HTML. No browser needed.

## Method

- Manjeet Singh, "How to Write Evals for Anything":
  https://manjeet.substack.com/p/how-to-write-evals-for-anything
- Hamza Tahir, "How to build evals for an agent, starting with its
  traces":
  https://www.linkedin.com/pulse/how-build-evals-agent-starting-its-traces-hamza-tahir-o1ykf/
