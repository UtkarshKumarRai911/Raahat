# Raahat · Winter relief dispatch

A Delhi relief coordinator has 120 blankets at three hubs, another 32 on the road and requests for 180. Which shelters get the next delivery? Can two volunteers accidentally collect the same bundle? What happens if a local donor arrives mid-route?

Raahat is a working **Winter Hacks 2026** simulation. It lets a coordinator review allocations, lets volunteers claim and deliver them, and redirects surplus when a shelter's needs fall. The locations, temperature, people, urgency thresholds and inventory are illustrative. The map uses real Delhi geography. No personal data or live shelter requests are needed.

![Raahat dashboard with three relief hubs, two in-transit runs and six shelter requests](docs/overview.png)

[Run locally](#local-demo) · [Deploy on AWS](#aws-cloudshell) · [Engineering notes](docs/design.md) · [Submission writeup](docs/submission.md)

## What if a hub closes?

Open **Simulate shortage** on the overview. Close Karol Bagh to see the shortage rise from 28 to 78 blankets. Reset stock, then select **Draft donation request** to get a copyable English and Hindi appeal for the missing 8 blankets at Bangla Sahib and 20 at Patel Nagar. **Simulate +28 blankets** shows the effect of meeting that target.

The simulator calls the same minimum-cost flow planner as the approval screen. Only unassigned hub stock changes in the preview. Existing pickups stay assigned. Close the simulator to return to the shared board. To record a donation that has actually arrived, use Inventory.

![Scenario controls and projected shelter coverage](docs/simulator.png)

## Try one shift

1. Open **Optimize distribution**. The starting board has 60 units of uncovered critical demand. Serving the oldest requests first would cover 32 of them. The proposed plan covers 60, leaving 28 lower-priority needs uncovered. Both strategies use exactly the same stock. Approve the eight pickups.
2. In **Dispatch**, choose Kabir Sharma and open the 25-blanket Kashmere Gate pickup. For a second view, use **Demo mode → Copy board link** and open it in another browser. Select Diya Jain there. Attempt the same claim in both windows. One reservation can win. The board refreshes on focus and every eight seconds while visible.
3. Confirm pickup as Kabir. Open the trip in **In transit**, enter the displayed demo PIN and confirm delivery. Kashmere Gate still needs 20 blankets, all on Aarav's truck.
4. In **Shelters**, change Kashmere Gate's remaining need to 10. Preview the split. Aarav keeps 10 for Kashmere Gate and redirects 8 to Bangla Sahib and 2 to Patel Nagar. Approve the change and inspect **Recent activity**.
5. Record a donation in **Inventory** and run the planner again. Reset the scenario under **Demo mode**.

![Review of critical coverage and proposed pickups](docs/plan.png)

## Local demo

Use a Unix shell with Python 3.12, pip, Node 22.12+ with npm, Java 17+ (tested on 21), curl and tar. The installer downloads DynamoDB Local directly from AWS. No AWS account or API key is needed.

```bash
git clone https://github.com/UtkarshKumarRai911/Raahat.git
cd Raahat
bash scripts/local.sh
```

Open http://localhost:3000. The runner starts DynamoDB Local on port 8765, creates the local table if needed, and serves the built app. Keep both ports private. Later runs only need `.venv/bin/python run.py`. Run `bash scripts/build.sh` after frontend changes. For development, run `npm run dev` in `frontend` alongside the Python server.

### Check the results

Leave the local app running. From a second terminal in the repository, run the following.

```bash
source .venv/bin/activate
python -m pip install pytest playwright
INTEGRATION=1 python -m pytest -q
python scripts/race.py
python scripts/inspect_board.py
python -m playwright install chromium
python tests/browser.py
```

The inspection script prompts for the full local board URL, including the fragment. Set `CHROMIUM` to a compatible installed executable to skip the browser download. The race harness uses a separate board, 100 synchronized HTTP requests and six eligible simulated volunteers. It checks for one reservation, 99 explicit conflicts, exactly one revision increase and unchanged inventory. These are local correctness checks. Cloud latency and throughput have not been measured.

## AWS CloudShell

The demo uses the AWS SDK for Python, AWS Lambda Powertools and DynamoDB Local. The AWS SAM template adds API Gateway HTTP API, Lambda, managed DynamoDB and CloudWatch Logs. The same function serves the compact static app and API from a single origin.

**Deployment creates a publicly reachable demo and may incur AWS charges.** Check your account plan, permissions and region. Use a development account with permission to create the CloudFormation stack, its scoped Lambda role, an artifact bucket and the services in [template.yaml](template.yaml). No passwords or keys belong in the repository. The script uses CloudShell's temporary session. The URL without a fragment creates a new isolated sample board. Anyone with a specific board link can edit that board. Leave out real data.

Open [AWS CloudShell](https://console.aws.amazon.com/cloudshell/home) and run this in a clean directory. The sample command uses Sydney. Set AWS_REGION to ap-south-1 to use Mumbai instead.

```bash
git clone --depth 1 https://github.com/UtkarshKumarRai911/Raahat.git && cd Raahat && AWS_REGION=ap-southeast-2 bash scripts/deploy.sh
```

The script needs Git, npm, Python 3 with pip, AWS CLI and SAM CLI. It builds with the lockfile, packages Linux dependencies for Python 3.12, and deploys the stack `raahat-demo` with a generated IAM role. It prints the public **Demo URL**, then checks the home page and a real DynamoDB-backed request. Save the URL without the fragment for judges. Check in a signed-out browser. If the checkout already exists, enter it and run `git pull --ff-only && AWS_REGION=ap-southeast-2 bash scripts/deploy.sh` instead.

- To build without deploying, run `bash scripts/deploy.sh --package-only`. To lint, run `cfn-lint template.yaml` with cfn-lint installed.
- To show AWS in a recording, use **Demo mode** to show the store and revision, then show a redacted CloudWatch log for the Dispatch function. Powertools logs include the operation and revision. Hide account details.
- API throttling limits request rates. It does not cap spend. Board items and receipts become eligible for DynamoDB TTL deletion after a day without updates. CloudWatch log retention is seven days. Local TTL cleanup is not automatic.
- When finished with judging, review and run `sam delete --stack-name raahat-demo --region ap-southeast-2` in the deployed region. This deletes the demo and its data. Check the SAM managed artifact bucket for remaining deployment objects. It may be shared with other apps.

## Scope and credits

This is a synthetic, single-shift coordination demo. The PIN is deliberately visible for walkthroughs. Production use would require authenticated roles, private PIN delivery, validated shelter locations, return workflows and local oversight. The map displays schematic paths and estimated truck positions. It does not track people.

The solo project uses OpenAI Codex for implementation, design, tests, documentation and demo preparation. The idea builds on the organizers' [Blanket Run prompt](https://www.wemakedevs.org/aws/winter#ideas). See [credits](docs/credits.md) for map data, code and font licenses.
