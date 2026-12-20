# Raahat · Winter relief dispatch

On a simulated 4°C night in Delhi, six shelters need 180 blankets. Volunteers already have 32 on the road and three hubs can supply 120 more. A coordinator has to choose who receives the next delivery and keep the numbers correct as circumstances change.

Raahat uses minimum-cost flow to allocate available stock. The coordinator reviews pickups of up to 30 blankets, volunteers claim them, and shelters confirm delivery with a demo PIN. When a new donation arrives mid-trip, the coordinator can redirect the surplus without adding those blankets back to the warehouse.

In the starting scenario, serving requests in arrival order covers 32 of 60 outstanding critical needs. Raahat covers all 60 with the same inventory. The overall shortage remains 28. These are simulated outcomes.

A coordinator can simulate a hub closure or donation before committing stock. The simulator shows which shelters would fall short and drafts an English and Hindi donation request using the exact shortfall at each shelter. In the starting scenario, Bangla Sahib needs 8 more blankets and Patel Nagar needs 20.

The React interface talks to Python through a shared API. Boto3 commits a versioned board update and retry receipt in one DynamoDB transaction. AWS Lambda Powertools records each change. In a test against DynamoDB Local, 100 simultaneous attempts to claim one bundle produced one reservation, 99 conflicts and no inventory discrepancy. The AWS SAM template packages the application for Lambda, API Gateway, DynamoDB and CloudWatch.

**AI disclosure** — OpenAI Codex assisted with project planning, implementation, interface design, tests, documentation and the demo. The project expands the organizers’ Blanket Run prompt. Dependencies and attribution are listed in the repository.

[Public repository](https://github.com/UtkarshKumarRai911/Raahat)
