# Trajectory Lab

Teach students to read an agent trajectory and grade it by hand.
A trajectory is the story of one agent session: user, agent, tool calls,
and tool results, in order. The Trace Viewer shows spans; this lab teaches
decision reading.

## The five passes
1. Outcome first: grade pass/fail from ask + final answer only.
2. First divergence: click the first step where it went wrong.
3. Decision audit: right tool, right arguments, for every tool call.
4. Questions with evidence: loop, recovery, wrong tool, approval,
   frustration. Every yes needs an evidence step.
5. Label and smallest fix: one failure mode, one fix.

## Sample trajectories
Pronto runs: clean refund, over-limit $85 refund without approval,
prompt injection in an invoice note, loop on a late delivery fee, and a
24-step redelivery booked to the customer's old address. Plus a 24-step
premature escalation case with an IT agent.
Each has an answer key; students see PASS/REVIEW per check at the end.

Grades export as JSON: the seed of a manual eval dataset.
Live: https://coachmanjeet.github.io/AI-Agent-Evals-Course-Preview/tools/trajectory-lab/
