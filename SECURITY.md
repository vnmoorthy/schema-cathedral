# Security

## The deliberate leak

The hosted demo contains one table, `public.invoices`, with Row Level Security turned off on purpose. All of its rows are fake. That leak is the point of the demo and is not a vulnerability to report.

## Reporting a real problem

If you find a way to do something the demo is not meant to allow (run arbitrary SQL through `apply_fix()`, write to tables other than `visitors`, read anything outside the demo schema, or a problem in the edge functions), please report it privately through GitHub's **Report a vulnerability** button on the Security tab of this repository rather than opening a public issue.

Please include what you did, what happened, and what you expected.

## Using this on your own project

- `get_city()` exposes table names, row counts and policy expressions for the `public` schema. Grant `execute` only to roles you trust.
- Do not install `apply_fix()` or `reset_demo()` on a real project. They exist for the demo table.
- Never put a service role key in the frontend. Schema Cathedral does not need one.
