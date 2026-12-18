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

    def playbook_for(self, title: str) -> Playbook:
        lowered = title.lower()
        for playbook in self.playbooks:
            if playbook.match in lowered:
                return playbook
        return generic_playbook(title)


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
        )
    ],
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
        )
    ],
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
        )
    ],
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
