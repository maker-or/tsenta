import { TurnFailedError } from "eve/client";
import { useRef, useState } from "react";
import { AgentChat } from "@/components/agent-chat";
import { AgentHeader } from "@/components/agent-header";
import { PatienceContext } from "@/components/cant-reach-tsenta";
import type { JobMatch } from "@/components/dashboard-data";
import { PastChats } from "@/components/past-chats";
import { StartsUnsentContext } from "@/components/question-steps";
import { type FormField, SKIP_FORM } from "@/lib/inline-form";
import {
	applyingTopics,
	defineEntry,
	type Named,
	type StageState,
	stageOf,
} from "@/showcase/entry";
import { ANY_BUTTON, isResult, usePress } from "@/showcase/press";
import {
	type DETAILS,
	FORMS,
	type PRESSES,
	pressing,
	pretendApplying,
} from "@/showcase/pretend-applying";
import { PretendBackend } from "@/showcase/pretend-backend";
import { pretendMochi, type Step, type Turn } from "@/showcase/pretend-mochi";
import { jobs as allJobs, longJob } from "@/showcase/samples";

const NEW = {
	new: ["Empty", "A new chat, before anyone has said anything."],
} satisfies Record<string, Named>;
const WORKING = {
	thinking: [
		"Thinking",
		"You sent a message, and Mochi hasn’t started to answer.",
	],
	slow: [
		"Taking a while",
		"Mochi has been quiet for 30 seconds, so we say it is still on it.",
	],
	writing: ["Writing", "The answer is appearing word by word."],
} satisfies Record<string, Named>;
const ANSWERED = {
	jobs: ["Jobs found", "Mochi found jobs, each with its own Apply button."],
	noJobs: [
		"No jobs found",
		"The search worked, but nothing fits what you asked for.",
	],
	answer: [
		"Long answer",
		"A reply with headings, lists, a table and a link, to see how they all look.",
	],
	email: [
		"Referral email",
		"Mochi found someone who can refer you, and wrote to them. You send it.",
	],
	linkedin: [
		"Referral on LinkedIn",
		"There is no email for this person, so it is a short LinkedIn note.",
	],
	noCredit: [
		"Our AI credit ran out",
		"We ran out of money for the AI. It is our problem, and your coins are safe.",
	],
} satisfies Record<string, Named>;
const ASKING = {
	question: [
		"Asking",
		"Mochi needs a few answers from you before it can go on.",
	],
	answered: ["Answered", "You answered, and Mochi goes on."],
	skipped: [
		"Skipped",
		"You skipped the questions, and Mochi goes on without them.",
	],
} satisfies Record<string, Named>;
/** Every state told with a drawing of Mochi, together so they can be seen in one go. */
const PICTURES = {
	error: [
		"Mochi failed",
		"Something broke while Mochi was answering. You can try again.",
	],
	tooBusy: [
		"Mochi is too busy",
		"Too many people are writing at once. It works again in a minute.",
	],
	noReply: ["No reply came", "Mochi finished without saying anything."],
	stopped: ["You stopped it", "You pressed stop while Mochi was answering."],
	noAnswer: [
		"Tsenta didn’t answer",
		"Mochi asked Tsenta for something and heard nothing back. It looks the same wherever it happens: finding jobs, starting, or in the middle of applying.",
	],
	closed: [
		"This chat is over",
		"Everything Mochi reads and writes costs tokens, and tokens cost us money. So each chat gets about $1.50 of them: 10 million read, or 1 million written. A chat also closes after 30 days without a message. Either way, you start a new one.",
	],
	"start-other": [
		"Applying didn’t start",
		"You pressed Apply, and it failed on Tsenta’s side for no clear reason.",
	],
	"start-closed": [
		"The job is closed",
		"You pressed Apply, but the employer stopped taking applications.",
	],
	"start-unsupported": [
		"The site isn’t supported",
		"You pressed Apply, but the employer uses a website Tsenta can’t apply on.",
	],
	"start-coins": [
		"Out of coins",
		"Each application costs a coin, and you have none left.",
	],
} satisfies Record<string, Named>;
type Talking =
	| keyof typeof NEW
	| keyof typeof WORKING
	| keyof typeof ANSWERED
	| keyof typeof ASKING
	| Exclude<keyof typeof PICTURES, `start-${string}`>;
type Conversation = Talking | "applying";

const ANSWER = `Here is how the two roles compare.

### What stands out

- **Lanternfield** wants React and TypeScript, which is most of your last job.
- **Accessibility** comes up three times in the posting, and your resume mentions it once.
- They ask for \`Storybook\`, which you haven’t listed.

| | Lanternfield | Your resume |
| --- | --- | --- |
| Experience | 3+ years | 4 years |
| React | Required | Yes |
| Storybook | Nice to have | Not listed |

1. Add the accessibility work to your summary.
2. Mention Storybook, if you’ve used it.
3. Then apply. It was posted this week.

You can read [how they work](https://example.com) first.`;

const QUESTIONS: FormField[] = [
	{
		label: "Where would you like to work?",
		component: "radio",
		options: ["Remote", "Hybrid", "On-site"],
	},
	{ label: "When can you start?", component: "date" },
	{
		label: "Anything else I should look for?",
		component: "textarea",
		optional: true,
	},
];
const ANSWERS = JSON.stringify({
	[QUESTIONS[0].label]: "Remote",
	[QUESTIONS[1].label]: "2027-02-01",
});

const PAST_CHATS = [
	{ chatId: "pretend", title: "Find me a few frontend jobs" },
	{ chatId: "2", title: "Is the Pebble & Oak posting worth my time?" },
	{
		chatId: "3",
		title:
			"I’d like something remote, with a small team where accessibility is taken",
	},
];

const ASK = "Find me a few frontend jobs";
const LONG_ASK = `${ASK}. I’ve spent four years on React and TypeScript, mostly on design systems, and I’d like something where accessibility is taken seriously. Remote is best, but I could do two days a week in an office if it’s close to Oakland. I’d rather not work on ads or gambling, and I’d like a team that is small enough for me to know everyone, with people I can learn from.`;
const COMPARE = "How do I compare with that job?";
const LONG_COMPARE = `${COMPARE} I’m not sure four years is enough, and most of that was on one product. I’ve done a lot of accessibility work, but I never wrote much of it down, and I’ve only used Storybook on the side. Tell me what stands out, what is missing, and what I should change on my resume before I apply.`;
const LOOK = "Start with the first one. It’s the closest match.";
const ON_IT = "I’m on it. I’ll tell you when I need you.";
const FORM: Step[] = [
	{ say: "A few quick questions, so I look in the right places." },
	{ ask: QUESTIONS },
];

const contact = {
	contactId: "contact",
	fullName: "Priya Raman",
	title: "Senior Frontend Engineer",
	connectionReason: "You both worked at Harbor Labs",
};
/** From the brief's referral button to a note that is ready to send. */
const referral = (channel: "email" | "linkedin"): Turn[] => [
	{
		person:
			"Find someone at Harborlight Health who could refer me for Frontend Engineer, and write them a note.",
	},
	{
		mochi: [
			{ use: "find_contacts", output: { contacts: [contact] } },
			{
				use: "save_note",
				output: {
					contactId: contact.contactId,
					fullName: contact.fullName,
					companyName: "Harborlight Health",
					channel,
					...(channel === "email"
						? {
								to: "priya.raman@example.com",
								subject: "Frontend Engineer at Harborlight Health",
								message:
									"Hi Priya,\n\nWe both worked at Harbor Labs, so I hope you don’t mind me writing. I applied for the Frontend Engineer role at Harborlight Health two weeks ago. If you think I’d be a fit, would you be open to referring me? I’m happy to send my resume.\n\nSam",
							}
						: {
								to: null,
								subject: null,
								message:
									"Hi Priya, we both worked at Harbor Labs. I applied for Frontend Engineer at Harborlight Health and would love your view. Open to connecting?",
							}),
					linkedinUrl: "https://www.linkedin.com/in/example",
				},
			},
			{
				say: "I picked Priya because you both worked at Harbor Labs. Read it over, then send it yourself.",
			},
		],
	},
];

const search = (jobs: JobMatch[]): Step => ({
	use: "find_jobs",
	output: { jobs, hasMore: false, emptyMessage: null },
});

const failedWith = (name: string) =>
	new TurnFailedError("turn", { code: "MODEL_CALL_FAILED", name, message: "" });

/** The conversation as it is when this page opens. */
function openingOf(
	conversation: Conversation,
	jobs: JobMatch[],
	long: boolean,
	pressed: boolean,
): Partial<Parameters<typeof pretendMochi>[0]> & { turns: Turn[] } {
	const person: Turn = { person: long ? LONG_ASK : ASK };
	const compare = long ? LONG_COMPARE : COMPARE;
	const found: Turn[] = [person, { mochi: [search(jobs), { say: LOOK }] }];
	const form = (answer?: { text?: string; optionId?: string }): Step[] => [
		FORM[0],
		{ ask: QUESTIONS, answer },
	];
	switch (conversation) {
		case "new":
			return { turns: [] };
		case "thinking":
		case "slow":
			return { turns: [person], status: "busy" };
		case "writing":
			return {
				turns: [
					{ person: compare },
					{ mochi: [{ say: ANSWER.slice(0, 190) }], writing: true },
				],
				status: "busy",
			};
		case "answer":
			return {
				turns: [{ person: compare }, { mochi: [{ say: ANSWER }] }],
			};
		case "jobs":
			return { turns: found };
		case "email":
		case "linkedin":
			return { turns: referral(conversation) };
		case "noJobs":
			return {
				turns: [
					person,
					{
						mochi: [
							search([]),
							{
								say: "I didn’t find anything new for that. Want me to look a little wider, or further back than this week?",
							},
						],
					},
				],
			};
		case "noAnswer":
			return {
				turns: [
					person,
					{
						mochi: [
							{ say: "Let me look." },
							{ use: "find_jobs", silent: true },
							{ say: "I couldn’t load any jobs just now." },
						],
					},
				],
			};
		case "applying":
			return {
				turns: pressed
					? [...found, { press: jobs[0] }, { mochi: [{ say: ON_IT }] }]
					: found,
			};
		case "question":
			return { turns: [person, { mochi: form() }] };
		case "answered":
			return {
				turns: [
					person,
					{
						mochi: [
							...form({ text: ANSWERS }),
							{ say: "Thanks. Looking now." },
						],
					},
				],
			};
		case "skipped":
			return {
				turns: [
					person,
					{
						mochi: [
							...form({ optionId: SKIP_FORM }),
							{ say: "No problem. I’ll go by your profile." },
						],
					},
				],
			};
		case "error":
			return { turns: [person], error: new Error("The model failed") };
		case "tooBusy":
			return {
				turns: [person],
				error: failedWith("AI Gateway rate limit exceeded"),
			};
		case "noCredit":
			return {
				turns: [person],
				error: failedWith("Anthropic credit balance exhausted"),
			};
		case "noReply":
			return { turns: [person, { mochi: [] }] };
		case "stopped":
			return {
				turns: [person, { mochi: [{ say: "Let me look for some" }] }],
				stopped: true,
			};
		case "closed":
			return { turns: found, overLimit: true };
	}
}

/** What Mochi says to something new: enough to try every kind of reply. */
const replies =
	(jobs: JobMatch[]) =>
	({ text, jobId }: { text: string; jobId: string | null }): Step[] => {
		if (jobId) return [{ say: ON_IT }];
		if (/\b(ask|questions?|form)\b/i.test(text)) return FORM;
		if (/\bapply\b/i.test(text)) {
			return [
				{ use: "offer_application", output: { job: jobs[0] } },
				{ say: "Press Apply when you’re ready." },
			];
		}
		if (/\b(jobs?|roles?|find|look)\b/i.test(text)) {
			return [search(jobs), { say: LOOK }];
		}
		return [{ say: ANSWER }];
	};

type ChatValues = {
	state: Talking | keyof typeof PICTURES | StageState;
	details: keyof typeof DETAILS;
	form: keyof typeof FORMS;
	press: keyof typeof PRESSES;
	longText: boolean;
};

const SEND_ANSWERS = {
	key: "press" as const,
	ask: "Your answers",
	options: {
		works: ["Not given yet", "The questions wait for your answers."],
		fails: [
			"Didn’t send",
			"You answered, but it didn’t reach us. Your answers are kept, so you can send them again.",
		],
	} satisfies Record<string, Named>,
};

export const chat = defineEntry<ChatValues>({
	id: "chat",
	name: "Chat",
	widths: { desktop: 1100, phone: 390 },
	heights: { desktop: 760, phone: 780 },
	topics: [
		{ name: "Mochi illustrations", states: PICTURES },
		{ name: "New chat", states: NEW },
		{ name: "Mochi is working", states: WORKING },
		{ name: "Mochi answered", states: ANSWERED },
		{ name: "Mochi asks you", states: ASKING },
		// Not applied yet is Jobs found, Filling in the form is Tailoring resume, and
		// Didn't start is among the illustrations.
		...applyingTopics("none", "filling", "problem"),
	],
	start: {
		state: "new",
		details: "none",
		form: "questions",
		press: "works",
		longText: false,
	},
	// An empty chat has no text yet.
	longText: ({ state }) => state !== "new",
	details({ state, details }) {
		switch (state) {
			case "at-details":
				return [
					{
						key: "details",
						ask: "Where can they be answered?",
						options: {
							some: ["Here", "Mochi asks for them in the chat."],
							unknown: [
								"Only on Tsenta",
								"They can’t be answered in this app. You add them on Tsenta.",
							],
						},
					},
					...(details === "unknown" ? [] : [SEND_ANSWERS]),
				];
			case "at-form":
				return [
					{ key: "form", ask: "The form", options: FORMS },
					pressing("Send", "Skip this job"),
				];
			default:
				return [];
		}
	},
	Demo({ values, restart }) {
		const { state } = values;
		const why = state.startsWith("start-")
			? (state.slice(6) as "other" | "closed" | "unsupported" | "coins")
			: null;
		const stage = why ? "problem" : stageOf(state);
		const applying = stage !== null;
		const conversation: Conversation =
			why || stageOf(state) ? "applying" : (state as Talking);
		// Only the app knows about these, so they can't come from the list.
		const own = stage === "details" || stage === "problem";
		const root = useRef<HTMLDivElement>(null);
		const [{ answers, useAgent }] = useState(() => {
			const [first, ...rest] = allJobs.slice(0, 4);
			const jobs = [values.longText ? longJob(first) : first, ...rest];
			return {
				answers: pretendApplying({
					...(applying &&
						!own && {
							at: { jobId: first.id, stage: stage as never },
						}),
					start: why ?? "works",
					details: values.details,
					form: values.form,
					press: values.press,
				}),
				useAgent: pretendMochi({
					...openingOf(conversation, jobs, values.longText, !own),
					answersFail: values.press === "fails",
					replyTo: replies(jobs),
					afterAnswer: [{ say: "Thanks, that helps." }, search(jobs)],
				}),
			};
		});

		// These come after a press, so the page presses the real button.
		const result = isResult(values.press);
		usePress(root, own ? ["Apply"] : result && applying ? [ANY_BUTTON] : []);

		return (
			<PretendBackend
				answers={answers}
				// Without a name: the chat remembers one, and would keep a made-up one.
				dashboard={{ firstName: { status: "ready", data: null } }}
			>
				<PatienceContext
					value={{
						tsenta: Infinity,
						mochi: state === "slow" ? 0 : Infinity,
					}}
				>
					<StartsUnsentContext value={isResult(values.press)}>
						<div ref={root} className="bg-surface-1">
							<AgentChat
								chatId={conversation === "new" ? undefined : "pretend"}
								onChatCreated={() => {}}
								onNewChat={restart}
								header={
									<AgentHeader>
										<PastChats
											chats={PAST_CHATS}
											current="pretend"
											onOpen={() => {}}
											onNew={restart}
										/>
									</AgentHeader>
								}
								useAgent={useAgent}
							/>
						</div>
					</StartsUnsentContext>
				</PatienceContext>
			</PretendBackend>
		);
	},
});
