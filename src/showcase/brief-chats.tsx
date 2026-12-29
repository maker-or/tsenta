import { useState } from "react";
import { AgentChat } from "@/components/agent-chat";
import { AgentHeader } from "@/components/agent-header";
import { PatienceContext } from "@/components/cant-reach-tsenta";
import { PastChats } from "@/components/past-chats";
import type { MochiAgent } from "@/lib/mochi-agents";
import { defineEntry, type Named } from "@/showcase/entry";
import { pretendApplying } from "@/showcase/pretend-applying";
import { PretendBackend } from "@/showcase/pretend-backend";
import { pretendMochi, type Step, type Turn } from "@/showcase/pretend-mochi";
import { EARLIER_CHATS } from "@/showcase/samples";

// The two chats a button in the morning brief opens, each with its own Mochi, and one
// where they take over from each other. What can happen in any chat, such as a failed
// reply, is in the Chat entry.

const SIZE = {
	widths: { desktop: 1100, phone: 390 },
	heights: { desktop: 760, phone: 780 },
};
const NEVER = { tsenta: Infinity, mochi: Infinity };

function BriefChat({
	agent,
	title,
	turns,
	busy,
	replyTo,
	restart,
}: {
	agent: MochiAgent;
	title: string;
	turns: Turn[];
	busy: boolean;
	replyTo: (message: { text: string }) => Step[];
	restart: () => void;
}) {
	const [{ answers, useAgent }] = useState(() => ({
		answers: pretendApplying({}),
		useAgent: pretendMochi({
			turns,
			...(busy && { status: "busy" as const }),
			replyTo,
			// Neither asks with a form.
			afterAnswer: [],
		}),
	}));
	return (
		<PretendBackend
			answers={answers}
			dashboard={{ firstName: { status: "ready", data: null } }}
		>
			<PatienceContext value={NEVER}>
				<div className="bg-surface-1">
					<AgentChat
						chatId="pretend"
						agentName={agent}
						onChatCreated={() => {}}
						onNewChat={restart}
						header={
							<AgentHeader>
								<PastChats
									chats={[
										{ chatId: "pretend", title, agent },
										...EARLIER_CHATS,
									]}
									current="pretend"
									onOpen={() => {}}
									onNew={restart}
								/>
							</AgentHeader>
						}
						useAgent={useAgent}
					/>
				</div>
			</PatienceContext>
		</PretendBackend>
	);
}

const PRACTICE: Turn[] = [
	{
		person:
			"Help me practise for my interview with Brightwater Labs. Ask me one question at a time.",
		hidden: "[Morning brief pretend, prepare 0, interviews]",
	},
	{
		mochi: [
			{
				say: "You’re meeting Theo Marsh, who leads the frontend team, for 45 minutes. He wants one project and the trade-offs you made, so have your booking redesign ready.\n\nFirst one: what was the hardest decision in that project, and what did you give up?",
			},
		],
	},
	{
		person:
			"We dropped live updates so the calendar would load fast on old tablets.",
	},
	{
		mochi: [
			{
				say: "That’s a real trade-off, and you said why. Add what it changed, such as how much faster it got. Next: how did you know it was the right call?",
			},
		],
	},
	{ person: "Write a thank-you mail to Theo for after the interview." },
	{
		mochi: [
			{
				say: "Here it is. Change the second line if you end up talking about something else.\n\n```email\nTo: theo.marsh@example.com\nSubject: Thank you for today\n\nHi Theo,\n\nThank you for your time today. I liked talking through the booking redesign, and why we dropped live updates to make the calendar load fast.\n\nI’d love to do that kind of work with your team. If anything else would help, just ask.\n\nBest,\nSam\n```",
			},
		],
	},
];

const INTERVIEW = {
	thinking: [
		"Getting ready",
		"You pressed Practise in the brief, and Mochi is reading the job and the invite. This Mochi only does interviews, so it wears a tie and carries a briefcase.",
	],
	first: [
		"First question",
		"Mochi says who you’re meeting and what to have ready, then asks one question.",
	],
	feedback: [
		"Feedback",
		"You answered. Mochi says what was good and what to add, then asks the next one.",
	],
	mail: [
		"Mail",
		"You asked for a mail. It is laid out like an email: To, Subject, then the message, to copy. Every mail Mochi writes looks like this.",
	],
} satisfies Record<string, Named>;
/** How much of the conversation there is in each. */
const PRACTISED = { thinking: 1, first: 2, feedback: 4, mail: 6 };

export const interviewChat = defineEntry<{ state: keyof typeof INTERVIEW }>({
	id: "interview-chat",
	name: "Interview practice",
	...SIZE,
	topics: [{ name: "Interview practice", states: INTERVIEW }],
	start: { state: "feedback" },
	Demo: ({ values: { state }, restart }) => (
		<BriefChat
			agent="interviews"
			title="Help me practise for my interview with Brightwater Labs."
			turns={PRACTICE.slice(0, PRACTISED[state])}
			busy={state === "thinking"}
			replyTo={() => [
				{
					say: "Good, that’s clear. Say what you did yourself, not only the team. Next: what would you do differently now?",
				},
			]}
			restart={restart}
		/>
	),
});

const PEOPLE = [
	{
		contactId: "priya",
		fullName: "Priya Raman",
		title: "Senior Frontend Engineer",
		kind: "warm intro",
		connectionReason: "You both worked at Harbor Labs",
		reason: null,
		linkedinUrl: "https://www.linkedin.com/in/example",
		email: "priya.raman@example.com",
	},
	{
		contactId: "marcus",
		fullName: "Marcus Bell",
		title: "Engineering Manager",
		kind: "hiring manager",
		connectionReason: null,
		reason: null,
		linkedinUrl: "https://www.linkedin.com/in/example",
		email: "marcus.bell@example.com",
	},
	{
		contactId: "elena",
		fullName: "Elena Voss",
		title: "Technical Recruiter",
		kind: "recruiter",
		connectionReason: null,
		reason: null,
		linkedinUrl: "https://www.linkedin.com/in/example",
		email: null,
	},
];
type Person = (typeof PEOPLE)[number];
type Channel = "email" | "linkedin";

const ASKED: Turn = {
	person: "Who at Harborlight Health could refer me for Frontend Engineer?",
	hidden: "[Morning brief pretend, quiet 0]",
};
const FOUND: Turn[] = [
	ASKED,
	{
		mochi: [
			{ use: "find_contacts", output: { contacts: PEOPLE } },
			{
				say: "I’d start with Priya, since you both worked at Harbor Labs. Who should I write to?",
			},
		],
	},
];

function noteTo(person: Person, channel: Channel): Step[] {
	const { contactId, fullName, email, linkedinUrl, connectionReason } = person;
	const hi = `Hi ${fullName.split(" ")[0]},`;
	const met = connectionReason !== null;
	const written = {
		email: {
			to: email,
			subject: "Frontend Engineer at Harborlight Health",
			message: `${hi}\n\n${met ? "We both worked at Harbor Labs, so I hope you don’t mind me writing. " : ""}I applied for the Frontend Engineer role at Harborlight Health two weeks ago. If you think I’d be a fit, would you be open to referring me? I’m happy to send my resume.\n\nSam`,
		},
		linkedin: {
			to: null,
			subject: null,
			message: `${hi} ${met ? "we both worked at Harbor Labs. " : ""}I applied for Frontend Engineer at Harborlight Health and would love your view. Open to connecting?`,
		},
	}[channel];
	return [
		{
			use: "save_note",
			output: {
				contactId,
				fullName,
				companyName: "Harborlight Health",
				channel,
				linkedinUrl,
				...written,
			},
		},
		{
			say: met
				? "It opens with Harbor Labs, where you both worked. Read it over, then send it yourself."
				: "It’s short and says which role you applied for. Read it over, then send it yourself.",
		},
	];
}

const written = (person: Person, channel: Channel): Turn[] => [
	...FOUND,
	{
		person: `Write to ${person.fullName}`,
		hidden: `[Picked contact, id: ${person.contactId}]`,
	},
	{ mochi: noteTo(person, channel) },
];

const REFERRAL = {
	looking: [
		"Looking",
		"You asked for a referral in the brief, and Mochi is looking for people at the company. This Mochi only does connections, so it dresses as a mail carrier.",
	],
	people: [
		"People to ask",
		"Mochi found people who could refer you. You choose who to write to.",
	],
	email: ["Email", "You chose someone, and Mochi wrote to them. You send it."],
	linkedin: [
		"LinkedIn note",
		"There is no email for this person, so it is a short LinkedIn note.",
	],
	nobody: ["No one found", "Tsenta knows no one at this company."],
} satisfies Record<string, Named>;
const REFERRAL_TURNS: Record<keyof typeof REFERRAL, Turn[]> = {
	looking: [ASKED],
	people: FOUND,
	email: written(PEOPLE[0], "email"),
	linkedin: written(PEOPLE[2], "linkedin"),
	nobody: [
		ASKED,
		{
			mochi: [
				{ use: "find_contacts", output: { contacts: [] } },
				{
					say: "I couldn’t find anyone at Harborlight Health. Want me to try another company you applied to?",
				},
			],
		},
	],
};

export const referralChat = defineEntry<{ state: keyof typeof REFERRAL }>({
	id: "referral-chat",
	name: "Referral",
	...SIZE,
	topics: [{ name: "Referral", states: REFERRAL }],
	start: { state: "people" },
	Demo: ({ values: { state }, restart }) => (
		<BriefChat
			agent="connections"
			title="Who at Harborlight Health could refer me for Frontend Engineer?"
			turns={REFERRAL_TURNS[state]}
			busy={state === "looking"}
			replyTo={({ text }) => {
				const person = PEOPLE.find(({ fullName }) => text.includes(fullName));
				return person
					? noteTo(person, person.email ? "email" : "linkedin")
					: [{ say: "Press the button under the person you’d like to ask." }];
			}}
			restart={restart}
		/>
	),
});

const SWITCHED: Turn[] = [
	{ person: "Any news from Brightwater Labs?" },
	{
		mochi: [
			{
				say: "Yes. You have an interview with Theo Marsh, who leads the frontend team, for 45 minutes.",
			},
		],
	},
	{ person: "Help me practise for it." },
	{
		mochi: [
			{ use: "switch_mochi", output: { now: "interviews" } },
			{
				say: "Theo wants one project and the trade-offs you made. First one: what was the hardest decision in your booking redesign, and what did you give up?",
			},
		],
	},
	{
		person: "I’ll do that later. Who could refer me at Harborlight Health?",
	},
	{
		mochi: [
			{ use: "switch_mochi", output: { now: "connections" } },
			{ use: "find_contacts", output: { contacts: PEOPLE } },
			{
				say: "I’d start with Priya, since you both worked at Harbor Labs. Who should I write to?",
			},
		],
	},
	{ person: "None for now. Show me new jobs." },
	{
		mochi: [
			{ use: "switch_mochi", output: { now: "general" } },
			{
				say: "What should I look for: more frontend roles, or something new?",
			},
		],
	},
];

/** What they say decides who answers, as in the app. */
function handOver({ text }: { text: string }): Step[] {
	const turn = /refer/i.test(text)
		? SWITCHED[5]
		: /interview|practi[sc]e/i.test(text)
			? SWITCHED[3]
			: SWITCHED[7];
	return "mochi" in turn ? turn.mochi : [];
}

const SWITCHING = {
	live: [
		"As it happens",
		"Ask to practise for an interview, for a referral, or for new jobs. Mochi throws a smoke bomb and steps out in the other costume.",
	],
	interview: [
		"To interviews",
		"You asked to practise in an ordinary chat. Mochi goes on in a tie. What was said before keeps its look.",
	],
	referral: [
		"To a referral",
		"You asked who could refer you. Mochi goes on as a mail carrier.",
	],
	back: [
		"Back again",
		"You asked for jobs, so Mochi takes the costume off. It is one chat all along.",
	],
} satisfies Record<string, Named>;
const SWITCHES = { live: 2, interview: 4, referral: 6, back: 8 };

export const switchingChat = defineEntry<{ state: keyof typeof SWITCHING }>({
	id: "switching-chat",
	name: "Changing costumes",
	...SIZE,
	topics: [{ name: "Changing costumes", states: SWITCHING }],
	start: { state: "interview" },
	Demo: ({ values: { state }, restart }) => (
		<BriefChat
			agent="general"
			title="Any news from Brightwater Labs?"
			turns={SWITCHED.slice(0, SWITCHES[state])}
			busy={false}
			replyTo={handOver}
			restart={restart}
		/>
	),
});
