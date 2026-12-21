"""Cross-check exported binary predictions with Inspect AI. No inference."""
import asyncio
import json
import sys
from pathlib import Path

import inspect_ai
from inspect_ai.model import ModelName, ModelOutput
from inspect_ai.scorer import SampleScore, Target, accuracy, match
from inspect_ai.solver import TaskState


async def check(path):
    run = json.loads(Path(path).read_text(encoding="utf-8"))
    scorer = match(location="exact")
    results, errors = [], []
    for row in run["rows"]:
        prediction = "pass" if row["judge"]["score"] in (4, 5) else "fail"
        target = Target("pass" if row["ref"]["score"] in (4, 5) else "fail")
        state = TaskState(model=ModelName("mockllm/replay"), sample_id=row["id"],
                          epoch=1, input=row["prompt"], messages=[],
                          output=ModelOutput.from_content("replay", prediction))
        score = await scorer(state, target)
        if score.value == "I":
            errors.append(row["id"])
        results.append(SampleScore(score=score, sample_id=row["id"]))
    value = accuracy()(results)
    if abs(100*value-run["percent"]) > 0.050001 or sorted(errors) != sorted(
            r["id"] for r in run["rows"] if r["kind"] != "一致"):
        raise ValueError("Score or case mismatch")
    print(inspect_ai.__version__, run["judge"], len(results), value, sorted(errors))


for filename in sys.argv[1:]:
    asyncio.run(check(filename))
