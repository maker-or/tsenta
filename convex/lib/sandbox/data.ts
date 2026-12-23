// Made-up jobs, person and form questions for the Tsenta sandbox. Nobody here is
// real, and every link is on example.com.

/** What happens when someone applies. The job's text never says so. */
export type Scenario =
	/** Pauses on the filled form, with nothing left to answer. */
	| "review"
	/** Pauses on the filled form, with required questions left for the person. */
	| "questions"
	/** An application system that can't pause: approving the resume sends it. */
	| "no_pause"
	/** The employer's form breaks on the final submit. Fails and refunds. */
	| "fails"
	/** The posting closed. Refused at once, nothing used. */
	| "closed"
	/** Tsenta can't apply to this system. Refused at once, nothing used. */
	| "unsupported";

export type SandboxJob = {
	id: string;
	scenario: Scenario;
	title: string;
	companyName: string;
	company: { type: string; size: string };
	city: string;
	workplaceType: "REMOTE" | "HYBRID" | "ONSITE";
	jobType: "INTERNSHIP" | "ENTRY_LEVEL" | "MID_LEVEL" | "EXPERIENCED";
	seniorityLevel: string;
	matchScore: number;
	daysAgo: number;
	salary: [number, number] | null;
	yearsOfExperienceMin: number | null;
	sponsorship: string | null;
	skillTags: string[];
	about: string;
	work: string[];
	needs: string[];
};

export const JOBS: SandboxJob[] = [
	{
		id: "sandbox-frontend-engineer",
		scenario: "review",
		title: "Frontend Engineer",
		companyName: "Lanternfield",
		company: { type: "growth_startup", size: "51-200" },
		city: "San Francisco, CA",
		workplaceType: "HYBRID",
		jobType: "MID_LEVEL",
		seniorityLevel: "MID_LEVEL",
		matchScore: 94,
		daysAgo: 1,
		salary: [145000, 180000],
		yearsOfExperienceMin: 3,
		sponsorship: "AVAILABLE",
		skillTags: ["React", "TypeScript", "Accessibility"],
		about: "Lanternfield makes scheduling software for independent clinics.",
		work: [
			"Build the booking and calendar screens patients use every day",
			"Own accessibility across the web app",
		],
		needs: ["3+ years with React and TypeScript", "Care for small details"],
	},
	{
		id: "sandbox-product-engineer",
		scenario: "questions",
		title: "Product Engineer",
		companyName: "Pebble & Oak",
		company: { type: "early_startup", size: "11-50" },
		city: "Remote, US",
		workplaceType: "REMOTE",
		jobType: "MID_LEVEL",
		seniorityLevel: "MID_LEVEL",
		matchScore: 91,
		daysAgo: 0,
		salary: [130000, 165000],
		yearsOfExperienceMin: 2,
		sponsorship: "NOT_AVAILABLE",
		skillTags: ["React", "Node.js", "PostgreSQL"],
		about: "Pebble & Oak helps small furniture makers sell online.",
		work: [
			"Take features from a customer call to production",
			"Work across React, Node.js and PostgreSQL",
		],
		needs: ["2+ years shipping web products", "Comfort talking to customers"],
	},
	{
		id: "sandbox-design-engineer",
		scenario: "no_pause",
		title: "Design Engineer",
		companyName: "Marlow Studio",
		company: { type: "small_business", size: "11-50" },
		city: "New York, NY",
		workplaceType: "ONSITE",
		jobType: "MID_LEVEL",
		seniorityLevel: "MID_LEVEL",
		matchScore: 88,
		daysAgo: 2,
		salary: [120000, 150000],
		yearsOfExperienceMin: 3,
		sponsorship: null,
		skillTags: ["React", "CSS", "Motion"],
		about: "Marlow Studio designs and builds sites for museums.",
		work: [
			"Turn designs into fast, polished interfaces",
			"Prototype motion and interaction ideas",
		],
		needs: ["Strong CSS", "A portfolio of interface work"],
	},
	{
		id: "sandbox-fullstack-engineer",
		scenario: "fails",
		title: "Full Stack Engineer",
		companyName: "Northbay Freight",
		company: { type: "mid_size", size: "501-1000" },
		city: "Oakland, CA",
		workplaceType: "HYBRID",
		jobType: "MID_LEVEL",
		seniorityLevel: "SENIOR",
		matchScore: 84,
		daysAgo: 3,
		salary: null,
		yearsOfExperienceMin: 4,
		sponsorship: "AVAILABLE",
		skillTags: ["TypeScript", "Node.js", "AWS"],
		about: "Northbay Freight runs the software behind regional trucking.",
		work: [
			"Build the dispatch dashboard and the services behind it",
			"Improve how quickly live truck data reaches the screen",
		],
		needs: ["4+ years across frontend and backend"],
	},
	{
		id: "sandbox-ui-engineer",
		scenario: "closed",
		title: "UI Engineer",
		companyName: "Cinder Analytics",
		company: { type: "late_startup", size: "201-500" },
		city: "Austin, TX",
		workplaceType: "REMOTE",
		jobType: "MID_LEVEL",
		seniorityLevel: "MID_LEVEL",
		matchScore: 81,
		daysAgo: 6,
		salary: [135000, 170000],
		yearsOfExperienceMin: 3,
		sponsorship: "AVAILABLE",
		skillTags: ["React", "Charts", "Design systems"],
		about: "Cinder Analytics makes reporting tools for finance teams.",
		work: ["Build charts and tables that stay clear with real data"],
		needs: ["Experience with a design system"],
	},
	{
		id: "sandbox-web-developer",
		scenario: "unsupported",
		title: "Web Developer",
		companyName: "City of Fernhill",
		company: { type: "government", size: "1001-2000" },
		city: "Fernhill, CA",
		workplaceType: "ONSITE",
		jobType: "ENTRY_LEVEL",
		seniorityLevel: "ENTRY_LEVEL",
		matchScore: 73,
		daysAgo: 4,
		salary: [88000, 104000],
		yearsOfExperienceMin: 1,
		sponsorship: "NOT_AVAILABLE",
		skillTags: ["HTML", "JavaScript"],
		about: "Fernhill’s web team runs the city’s public services online.",
		work: ["Keep the city’s forms and pages working for everyone"],
		needs: ["Knowledge of web accessibility rules"],
	},
];

const PAY_ESTIMATE = "Estimated $140k–$175k, not from the employer";

/** `full` adds what only get-job-details returns. */
export function jobPosting(job: SandboxJob, full: boolean, now: number) {
	return {
		id: job.id,
		title: job.title,
		companyName: job.companyName,
		url: `https://jobs.example.com/${job.id}`,
		locations: [job.city],
		workplaceType: job.workplaceType,
		jobType: job.jobType,
		seniorityLevel: job.seniorityLevel,
		employmentType: "FULL_TIME",
		roleFamily: "SOFTWARE_ENGINEERING",
		yearsOfExperienceMin: job.yearsOfExperienceMin,
		sponsorship: job.sponsorship,
		clearanceRequired: false,
		skillTags: job.skillTags,
		matchScore: job.matchScore,
		datePosted: new Date(now - job.daysAgo * 86_400_000).toISOString(),
		salaryMin: job.salary?.[0] ?? null,
		salaryMax: job.salary?.[1] ?? null,
		salaryCurrency: job.salary ? "USD" : null,
		...(!job.salary && { payEstimate: { label: PAY_ESTIMATE } }),
		isSupportedAts: job.scenario !== "unsupported",
		// The list has just the name. The full posting describes the company.
		company: full
			? {
					name: job.companyName,
					stage: job.company.type,
					sizeBuckets: [job.company.size],
				}
			: job.companyName,
		...(full && {
			description: [
				`<p>${job.about}</p>`,
				`<h3>What you’ll do</h3><ul>${job.work.map((item) => `<li>${item}</li>`).join("")}</ul>`,
				`<h3>What we’re looking for</h3><ul>${job.needs.map((item) => `<li>${item}</li>`).join("")}</ul>`,
			].join(""),
		}),
	};
}

export const RESUME_PROFILE_ID = "sandbox-resume";

/** The person. Address and ZIP are left out, as a resume never has them. */
export const PERSONAL_INFORMATION: Record<string, unknown> = {
	firstName: "Sam",
	lastName: "Rivera",
	email: "sam.rivera@example.com",
	phone: "+1 415 555 0134",
	city: "San Francisco",
	state: "CA",
	country: "United States",
	linkedinUrl: "https://www.linkedin.com/in/example",
	githubUrl: null,
	website: "https://sam.example.com",
	title: "Frontend Engineer",
	summary:
		"Frontend engineer with four years of experience building web products in React and TypeScript.",
};

export const RESUME = {
	workExperience: [
		{
			id: "work-1",
			company: "Harbor Labs",
			role: "Frontend Engineer",
			startDate: "Mar 2024",
			endDate: "Present",
			isCurrentRole: true,
			location: "San Francisco, CA",
			responsibilities: [
				"Built the customer dashboard in React and TypeScript",
				"Fixed accessibility problems across the app",
				"Worked with two designers on a shared component library",
			],
			technologies: ["React", "TypeScript", "Tailwind CSS"],
			hidden: false,
		},
		{
			id: "work-2",
			company: "Tidewater Books",
			role: "Junior Web Developer",
			startDate: "Jun 2022",
			endDate: "Feb 2024",
			isCurrentRole: false,
			location: "Oakland, CA",
			responsibilities: [
				"Kept the online store running and added new pages",
				"Moved the checkout from jQuery to React",
			],
			technologies: ["React", "Node.js", "PostgreSQL"],
			hidden: false,
		},
	],
	projects: [
		{
			id: "project-1",
			title: "Quiet Hours",
			startDate: "Jan 2025",
			endDate: "Apr 2025",
			technologies: ["React", "Node.js"],
			githubUrl: null,
			liveUrl: "https://quiet-hours.example.com",
			details: ["A small app that finds calm places to work nearby"],
			hidden: false,
		},
		{
			id: "project-2",
			title: "Campus Radio Archive",
			startDate: "Sep 2021",
			endDate: "May 2022",
			technologies: ["HTML", "JavaScript"],
			githubUrl: null,
			liveUrl: null,
			details: ["Put 400 student radio recordings online"],
			hidden: false,
		},
	],
	education: [
		{
			id: "education-1",
			degree: "Bachelor of Science",
			major: "Computer Science",
			minor: null,
			university: "Example State University",
			startDate: "Aug 2018",
			endDate: "May 2022",
			gpa: "3.6",
			details: [],
			hidden: false,
		},
	],
	skillCategories: [
		{
			id: "skills-1",
			name: "Languages",
			skills: ["JavaScript", "TypeScript", "HTML", "CSS"],
			order: 0,
		},
		{
			id: "skills-2",
			name: "Tools",
			skills: ["Git", "Node.js", "PostgreSQL", "React", "Tailwind CSS"],
			order: 1,
		},
	],
	certifications: [],
};

const SUMMARY_ENDINGS = [
	"Known for accessible, carefully finished interfaces.",
	"Works closely with designers and ships in small, steady steps.",
	"Enjoys taking a feature from first sketch to production.",
	"Cares about speed, clarity and the small details.",
];

/**
 * The resume, tailored to a job: same facts, some wording and order changed, one
 * older project hidden. `redo` picks another version. Never adds an experience.
 */
export function tailoredResume(
	personalInformation: Record<string, unknown>,
	job: SandboxJob,
	redo: number,
) {
	const wanted = (skill: string) => job.skillTags.includes(skill);
	const [current, ...earlier] = RESUME.workExperience;
	return {
		personalInformation: {
			...personalInformation,
			title: job.title,
			summary: `Frontend engineer with four years of experience in ${job.skillTags.slice(0, 2).join(" and ")}. ${SUMMARY_ENDINGS[redo % SUMMARY_ENDINGS.length]}`,
		},
		...RESUME,
		workExperience: [
			{
				...current,
				responsibilities: [
					"Built the customer dashboard in React and TypeScript, from first prototype to release",
					"Found and fixed accessibility problems across the app",
					current.responsibilities[2],
				],
			},
			...earlier,
		],
		projects: RESUME.projects.map((project) => ({
			...project,
			hidden: project.id === "project-2",
		})),
		skillCategories: RESUME.skillCategories.map((category) => ({
			...category,
			skills: [
				...category.skills.filter(wanted),
				...category.skills.filter((skill) => !wanted(skill)),
			],
		})),
	};
}

export type FormField = {
	fieldId: string;
	label: string;
	kind: string;
	value: string | string[] | boolean | null;
	required: boolean;
	editable: boolean;
	/** Why it can't be edited here. */
	reason?: string;
	options?: { label: string; value: string }[];
};

const choices = (...labels: string[]) =>
	labels.map((label) => ({
		label,
		value: label.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
	}));

const COUNTRIES =
	"Argentina,Australia,Austria,Bangladesh,Belgium,Brazil,Canada,Chile,Denmark,Egypt,Finland,France,Germany,Ghana,India,Ireland,Italy,Japan,Kenya,Mexico,Netherlands,New Zealand,Nigeria,Norway,Poland,Portugal,Singapore,Spain,Sweden".split(
		",",
	);

/** The employer's form as Tsenta filled it, before the person's own edits. */
export function filledForm(
	job: SandboxJob,
	person: Record<string, unknown>,
	authorization: Record<string, unknown> | undefined,
): FormField[] {
	const text = (value: unknown) => (typeof value === "string" ? value : "");
	const yesNo = (value: unknown) =>
		typeof value === "boolean" ? (value ? "yes" : "no") : null;
	const locked = (
		fieldId: string,
		label: string,
		kind: string,
		value: unknown,
		reason = "Edit in your profile.",
	): FormField => ({
		fieldId,
		label,
		kind,
		value: text(value) || null,
		required: true,
		editable: false,
		reason,
	});
	const fields: FormField[] = [
		locked("firstName", "First Name", "text", person.firstName),
		{ ...locked("middleName", "Middle Name", "text", null), required: false },
		locked("lastName", "Last Name", "text", person.lastName),
		locked("mobilePhone.number", "Mobile Phone", "phone", person.phone),
		locked("email", "Email", "email", person.email),
		{
			fieldId: "standardFields.nationality.answer",
			label: "Nationality",
			kind: "single_select",
			// Real forms leave this one blank, as an empty text.
			value: "",
			required: false,
			editable: true,
			options: COUNTRIES.map((label) => ({
				label,
				value: label.toUpperCase(),
			})),
		},
		{
			fieldId: "standardFields.availability.answer",
			label: "Available To Join (in days)",
			kind: "text",
			value: "0",
			required: true,
			editable: true,
		},
		{
			fieldId: "work_authorized",
			label: "Are you legally authorized to work in the United States?",
			kind: "single_select",
			value: yesNo(authorization?.isAuthorizedToWork),
			required: true,
			editable: true,
			options: choices("Yes", "No"),
		},
		{
			fieldId: "sponsorship",
			label: "Will you need visa sponsorship, now or later?",
			kind: "single_select",
			value: yesNo(authorization?.needsSponsorship),
			required: true,
			editable: true,
			options: choices("Yes", "No"),
		},
		{
			fieldId: "why_us",
			label: `Why do you want to work at ${job.companyName}?`,
			kind: "textarea",
			value: `${job.about} I’d like to bring my experience with ${job.skillTags[0]} to that work.`,
			required: false,
			editable: true,
		},
		{
			fieldId: "heard_about",
			label: "How did you hear about us?",
			kind: "single_select",
			value: "job_board",
			required: false,
			editable: true,
			options: choices("Job board", "A friend", "Social media", "Other"),
		},
	];
	if (job.scenario === "questions") {
		fields.push(
			{
				fieldId: "start_date",
				label: "When can you start?",
				kind: "date",
				value: null,
				required: true,
				editable: true,
			},
			{
				fieldId: "currentSalary.amount",
				label: "Current Salary",
				kind: "text",
				value: null,
				required: true,
				editable: true,
			},
			{
				fieldId: "expectedSalary.amount",
				label: "Expected Salary",
				kind: "text",
				value: null,
				required: true,
				editable: true,
			},
			{
				fieldId: "proof_of_work",
				label:
					"Tell us about something you built and deployed. Share a link, what it does, and the hardest problem you solved while making it.",
				kind: "textarea",
				value: null,
				required: true,
				editable: true,
			},
			{
				fieldId: "work_areas",
				label: "Which kinds of work interest you?",
				kind: "multiselect",
				value: [],
				required: true,
				editable: true,
				options: choices("Interfaces", "APIs", "Data", "Customer support"),
			},
			{
				fieldId: "contact_ok",
				label: "You may contact me about other roles",
				kind: "checkbox",
				value: false,
				required: false,
				editable: true,
			},
		);
	}
	fields.push(
		locked(
			"candidateConsent",
			"I accept the Privacy Policy and consent to processing of my data for this application",
			"checkbox",
			"Yes",
			"Required to submit this application.",
		),
	);
	return fields;
}
