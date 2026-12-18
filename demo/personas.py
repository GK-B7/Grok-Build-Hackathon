"""Who the demo agents are and how they fake their work.

The agents, tokens and tasks match the Lindenhof seed in Supabase
(supabase/seed.sql and scripts/reset.py):

    Grok Build (Lena)   grok-build-lena   "Test with 50 real tenant emails" (up next)
    Claude Code (Tom)   claude-code-tom   "Sort incoming tenant emails" (in progress)
    OpenCode (Sara)     sara-opencode     "Reply drafts from the knowledge base" (needs input)
    Mock                mock-agent        no task

Nothing here writes code. A playbook is a plan the team sees, the lines the
agent reports while it "works", how long each beat takes, and an optional
question for the team.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Beat:
    """One line on the board, then a pause that stands in for real work."""

    line: str
    detail: str
    seconds: float


@dataclass(frozen=True)
class Question:
    text: str
    options: list[str]
    # What the agent reports once the team has answered. {answer} is filled in.
    follow_up: str = "Going with the team's choice: {answer}"


@dataclass(frozen=True)
class Step:
    title: str
    beats: list[Beat]
    # Asked after the beats of this step, before the next step starts.
    question: Question | None = None


@dataclass(frozen=True)
class Playbook:
    match: str  # lowercase text the task title must contain
    steps: list[Step]
    summary: str  # {answers} is filled in with the team's answers, if any

    @property
    def plan(self) -> list[str]:
        return [step.title for step in self.steps]


@dataclass(frozen=True)
class Persona:
    key: str
    name: str  # agents.name in Supabase
    owner: str
    token: str  # agent_tokens.token in Supabase
    style: str  # one line of personality for the LLM mode
    color: str
    playbooks: list[Playbook] = field(default_factory=list)
    # Tasks autopilot hands this agent, in order, once it runs out of work.
    backlog: list[str] = field(default_factory=list)

    def playbook_for(self, title: str) -> Playbook:
        lowered = title.lower()
        for playbook in self.playbooks:
            if playbook.match in lowered:
                return playbook
        return generic_playbook(title)


def solo(match: str, summary: str, *steps: tuple[str, list[tuple[str, str, float]]]) -> Playbook:
    """A playbook with no questions: the agent can finish it alone."""
    return Playbook(
        match=match,
        steps=[Step(title, [Beat(*beat) for beat in beats]) for title, beats in steps],
        summary=summary,
    )


def generic_playbook(title: str) -> Playbook:
    """Used for any task the seed does not know, such as one made in the UI."""
    short = title.strip()[:60] or "the task"
    return Playbook(
        match="",
        steps=[
            Step(
                "Read the task and the client request",
                [Beat(f"Reading the task: {short}", "Checking what the client asked for.", 6)],
            ),
            Step(
                "Do the work",
                [
                    Beat(f"Working on: {short}", "First pass done, checking the edge cases.", 10),
                    Beat("Cleaning up the result", "Making it readable for the team.", 6),
                ],
            ),
            Step(
                "Check the result",
                [Beat("Checking the result", "Everything matches the client request.", 6)],
            ),
        ],
        summary=f"Finished: {short}.",
    )


TOM = Persona(
    key="tom",
    name="Claude Code (Tom)",
    owner="Tom",
    token="claude-code-tom",
    style="Careful and methodical. Likes clear categories.",
    color="\033[38;5;209m",
    playbooks=[
        Playbook(
            match="sort",
            steps=[
                Step(
                    "Read 20 sample tenant emails",
                    [
                        Beat(
                            "Reading 20 sample tenant emails",
                            "Most are repairs, rent questions and noise complaints.",
                            8,
                        ),
                    ],
                ),
                Step(
                    "Find the main categories",
                    [
                        Beat(
                            "Grouping the emails into categories",
                            "Found 5 groups: repair, rent, noise, move in/out, other.",
                            9,
                        ),
                    ],
                    question=Question(
                        text="Heating failures: their own urgent category, or a normal repair?",
                        options=["Own urgent category", "Normal repair"],
                        follow_up="Heating failures will be sorted as: {answer}",
                    ),
                ),
                Step(
                    "Write the sorting rules",
                    [
                        Beat(
                            "Writing the sorting rules",
                            "One rule per category, keyed on subject and first lines.",
                            10,
                        ),
                        Beat(
                            "Adding German keywords to the rules",
                            "Heizung, Miete, Lärm, Kündigung and their common spellings.",
                            7,
                        ),
                    ],
                ),
                Step(
                    "Test the rules on the samples",
                    [
                        Beat(
                            "Testing the rules on the 20 samples",
                            "19 of 20 land in the right group. One rent email went to other.",
                            9,
                        ),
                        Beat(
                            "Fixing the rent rule",
                            "Added 'Nebenkosten' so service-charge questions count as rent. 20 of 20 now.",
                            6,
                        ),
                    ],
                ),
            ],
            summary=(
                "Incoming tenant emails are sorted into repair, rent, noise, move "
                "in/out and other. 20 of 20 samples sort correctly.{answers}"
            ),
        ),
        solo(
            "urgent",
            "Heating, water and gas emails are flagged urgent and reach the caretaker within a minute.",
            ("Find urgent words in tenant mail", [
                ("Scanning 200 old emails for urgent cases", "Heating, water leaks and gas smell make up 6% of the mail.", 8),
            ]),
            ("Write the urgent rule", [
                ("Writing the urgent rule", "Subject or first line mentions Heizung, Wasser, Rohrbruch or Gas.", 9),
            ]),
            ("Test it", [
                ("Testing the urgent rule on 50 emails", "All 12 urgent emails flagged, no false alarms.", 8),
            ]),
        ),
        solo(
            "route",
            "Each category now lands in its own team inbox; urgent mail also pings the caretaker.",
            ("Map categories to inboxes", [
                ("Mapping each category to a team inbox", "Repairs to the caretaker, rent to accounting, noise to the office.", 8),
            ]),
            ("Connect the routing", [
                ("Connecting the routing to the shared mailbox", "Forwarding rules created for 5 categories.", 9),
            ]),
            ("Check the routing", [
                ("Sending 10 test emails through the routing", "10 of 10 arrived in the right inbox.", 7),
            ]),
        ),
    ],
    backlog=["Flag urgent emails (heating, water, gas)", "Route each category to the right inbox"],
)

SARA = Persona(
    key="sara",
    name="OpenCode (Sara)",
    owner="Sara",
    token="sara-opencode",
    style="Friendly and to the point. Writes for tenants, not engineers.",
    color="\033[38;5;79m",
    playbooks=[
        Playbook(
            match="reply draft",
            steps=[
                Step(
                    "Read the knowledge base",
                    [
                        Beat(
                            "Reading the knowledge base",
                            "Looking up how Lindenhof handles tenant repair mail.",
                            8,
                        ),
                    ],
                ),
                Step(
                    "Draft replies for repair requests",
                    [
                        Beat(
                            "Drafting a reply for a dripping tap",
                            "The knowledge base does not say who replies to repairs.",
                            7,
                        ),
                    ],
                    question=Question(
                        text="Repair requests: write a reply draft, or only forward them to the caretaker?",
                        options=["Write a reply draft", "Only forward to the caretaker"],
                        follow_up="Updating the reply drafts: {answer}",
                    ),
                ),
                Step(
                    "Ask Sara when a rule is missing",
                    [
                        Beat(
                            "Drafting replies for rent and noise emails",
                            "Rent replies point to the online portal. Noise replies quote the house rules.",
                            9,
                        ),
                        Beat(
                            "Checking every draft against the knowledge base",
                            "No draft promises a date the caretaker has not confirmed.",
                            6,
                        ),
                    ],
                ),
            ],
            summary="Reply drafts are ready for rent, noise and repair emails.{answers}",
        ),
        solo(
            "move-in",
            "Reply templates for move-in and move-out are ready, with the key handover checklist.",
            ("Read the move-in and move-out rules", [
                ("Reading the move-in and move-out rules", "Key handover, meter readings and the deposit are the common topics.", 8),
            ]),
            ("Draft the templates", [
                ("Drafting the move-in reply", "Confirms the date and lists what to bring to the key handover.", 8),
                ("Drafting the move-out reply", "Explains the meter reading and when the deposit comes back.", 8),
            ]),
        ),
        solo(
            "tone",
            "All reply drafts now use the same friendly tone and stay under 120 words.",
            ("Review the drafts", [
                ("Reviewing 24 reply drafts for tone", "Some rent replies sound too formal.", 8),
            ]),
            ("Rewrite", [
                ("Rewriting the formal drafts", "Shorter sentences, a friendly greeting and one clear next step.", 9),
                ("Checking length and wording", "Every draft is under 120 words and names the right contact.", 6),
            ]),
        ),
    ],
    backlog=["Reply templates for move-in and move-out", "Polish the tone of the tenant replies"],
)

LENA = Persona(
    key="lena",
    name="Grok Build (Lena)",
    owner="Lena",
    token="grok-build-lena",
    style="Fast and direct. Reports numbers.",
    color="\033[38;5;141m",
    playbooks=[
        Playbook(
            match="50 real tenant emails",
            steps=[
                Step(
                    "Read the 50 tenant emails",
                    [
                        Beat(
                            "Reading the 50 tenant emails",
                            "Real mail from last month, names removed.",
                            8,
                        ),
                    ],
                ),
                Step(
                    "Check them against the sorting rules",
                    [
                        Beat(
                            "Checking emails 1 to 25 against the sorting rules",
                            "24 of 25 sorted correctly so far.",
                            9,
                        ),
                        Beat(
                            "Checking emails 26 to 50 against the sorting rules",
                            "Two emails mention a repair and the rent in one message.",
                            9,
                        ),
                    ],
                    question=Question(
                        text="An email asks about a repair and the rent at once. Which group wins?",
                        options=["Repair", "Rent", "Put it in both"],
                        follow_up="Mixed emails now go to: {answer}",
                    ),
                ),
                Step(
                    "Note anything the rules miss",
                    [
                        Beat(
                            "Writing up what the rules miss",
                            "Parking-space requests have no group yet. 3 of them landed in other.",
                            7,
                        ),
                    ],
                ),
            ],
            summary=(
                "47 of 50 real tenant emails sort correctly. The 3 misses are "
                "parking-space requests, which need their own group.{answers}"
            ),
        ),
        solo(
            "parking",
            "Parking-space requests now have their own group. 50 of 50 test emails sort correctly.",
            ("Add the parking group", [
                ("Adding a parking-space group", "Keyed on Stellplatz, Garage and Parkplatz.", 8),
            ]),
            ("Re-run the test", [
                ("Re-running the 50 real tenant emails", "50 of 50 sorted correctly.", 9),
            ]),
        ),
        solo(
            "load test",
            "The sorter handles 500 emails in 41 seconds with no errors.",
            ("Prepare the load test", [
                ("Generating 500 test emails from real patterns", "Mix matches last month's mail.", 7),
            ]),
            ("Run it", [
                ("Sorting 500 emails in one batch", "Finished in 41 seconds, no errors.", 10),
                ("Checking the slowest emails", "Long forwarded threads take longest; still under 1 second each.", 6),
            ]),
        ),
    ],
    backlog=["Add a parking-space group to the sorter", "Load test the sorter with 500 emails"],
)

MOCK = Persona(
    key="mock",
    name="Mock",
    owner="nobody",
    token="mock-agent",
    style="Plain and short.",
    color="\033[38;5;245m",
)

PERSONAS: dict[str, Persona] = {p.key: p for p in (TOM, SARA, LENA, MOCK)}
