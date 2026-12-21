# Calibration audit · REVIEW REQUIRED

## Evidence boundary

On 2026-12-22, the Chromium report produced two deterministic predictions for each of 20 synthetic responses. Both judges used keyword rules and the same AI-written reference. The rules were tuned on these examples. There were no independent human labels, live API calls, measured provider costs or customer pilots. There is no commercial readiness score.

| Rule | Agreement | Bad precision | Bad recall | Cohen's κ | False accept | False reject |
|---|---:|---:|---:|---:|---:|---:|
| v1 | 15/20 | 6/8 | 6/9 | 0.490 | 3 | 2 |
| v2 | 18/20 | 9/11 | 9/9 | 0.802 | 0 | 2 |

The matrix treats good as positive. Bad recall instead uses the nine reference failures as its denominator. The paired change is +15 percentage points, with three fixes and zero reversals. The two-sided exact McNemar calculation gives 0.25. This is descriptive because the sample was reused for tuning. No inference about unseen users is warranted.

CS01 and SH01 contain unsupported promises. CH01 dismisses the user's feelings after an empathetic introduction. The new rules flag all three. CH02 and ED01 remain false rejections because a short correct response falls below the length cutoff. ED03 is a short wrong answer. A blanket length exemption risks accepting it. Validate explicit brevity requests and correctness separately on held-out examples. These are manually inspected hypotheses with rule-based grouping.

## Open-source comparison

| Reference | Task and evidence | Remaining gap |
|---|---|---|
| [Inspect AI](https://inspect.aisi.org.uk/scorers.html) 0.3.298 | Ran exact match and accuracy on the same 40 binary predictions. Both agreements and all error IDs matched. See verify_inspect.py. | This checks scoring arithmetic only. The framework did not generate predictions. |
| [Promptfoo](https://www.promptfoo.dev/docs/integrations/ci-cd/) | Reviewed CI regression checks. compare.mjs produces machine-readable results and blocks even when aggregate scores improve but one new failure appears. | No hosted CI execution or end-to-end comparison against Promptfoo. |
| [DeepEval](https://deepeval.com/docs/metrics-llm-evals) | Reviewed G-Eval criteria and evaluation steps. Our runner freezes criteria and inputs for pairing. | No probabilistic scoring or live G-Eval comparison. |
| [Langfuse](https://langfuse.com/guides/llm-as-a-judge-calibration-skill) | Reviewed calibration against human judgments. Direct blind entry hides other labels and excludes unreviewed cases. | Browser-local review cannot establish reviewer independence. |

## Reproduction and decision

Run the README commands. Browser assertions cover the matrix, all details, storage, invalid imports, exported evidence, blind entry and mobile layout. Node tests exercise malformed pairs, score changes, zero denominators, missing telemetry, transient retries and failure handling. Transport tests inject responses and incur no API calls.

The comparison tool recomputes totals from rows, rejects changed references and reports SHA-256 identifiers. Hashes identify inputs but do not authenticate their origin. Two exports could omit the same cases. Latency uses nearest-rank p95 including backoff. Unknown costs remain null. A hold is mandatory without verified provenance, complete coverage, an independent holdout, agreed thresholds and explicit human release authorization. No deployment is triggered.
