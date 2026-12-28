import { usePostHog } from "@posthog/react";
import { useAction, useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useRef, useState } from "react";
import { showUndoToast, startUnlessUndone } from "@/components/app-toaster";
import { type JobMatch, useDashboard } from "@/components/dashboard-data";
import { errorCode, errorMessage, useSession } from "@/components/session";
import type { FormAnswer } from "@/lib/inline-form";
import { keep, readKept } from "@/lib/kept";
import { api } from "../../convex/_generated/api";

export type Application = FunctionReturnType<
	typeof api.applications.list
>["applications"][number];
type Refused = FunctionReturnType<typeof api.applications.list>["refused"];
export type FormDraft = Record<string, FormAnswer | undefined>;
type Details = FunctionReturnType<typeof api.applications.missingDetails>;

type Problem = {
	message: string;
	/** Trying again could work. It can't for a closed posting, say. */
	canRetry: boolean;
	/** Tsenta didn't answer, so nobody knows. */
	unreachable?: boolean;
	/** Trying again won't help, and there is a picture that says why. */
	picture?: "closed" | "unsupported" | "coins";
	/** They have no resume on Tsenta yet. */
	needsResume?: "yes" | "still";
};

const PICTURES: Record<string, Problem["picture"]> = {
	job_closed: "closed",
	site_unsupported: "unsupported",
	out_of_coins: "coins",
};

const problemOf = (error: unknown): Problem => ({
	message: errorMessage(error),
	canRetry: errorCode(error) !== "refused",
	unreachable: errorCode(error) === "unavailable",
	picture: PICTURES[errorCode(error) ?? ""],
	needsResume: errorCode(error) === "no_resume" ? "yes" : undefined,
});

/** An application as a state, with why it can never work when Tsenta said so. */
export const stateOfRow = (application: Application): ApplicationState => ({
	stage: application.stage,
	application,
	...(application.never && {
		problem: { message: "", canRetry: false, picture: application.never },
	}),
});

/** Where one job's application is, including the parts Tsenta doesn't see. */
export type ApplicationState = {
	stage:
		| Application["stage"]
		| "none"
		/** The person pressed Apply and it is being set up. */
		| "starting"
		/** Waiting for answers Tsenta needs first. */
		| "details"
		/** It couldn't start. */
		| "problem";
	application?: Application;
	problem?: Problem;
};

const NONE: ApplicationState = { stage: "none" };
const MOVING = ["tailoring", "filling", "sending"];
/** Waiting on Tsenta, so there is nothing for the person to do. */
export const isWorking = (stage: ApplicationState["stage"]) =>
	stage === "starting" || MOVING.includes(stage);
/** Stopped until the person does something. */
export const needsPerson = (stage: ApplicationState["stage"]) =>
	stage === "details" || stage === "resume" || stage === "form";
/** Free to apply to: never applied, or skipped. */
export const canApply = (stage: ApplicationState["stage"]) =>
	stage === "none" || stage === "skipped";

/** It didn't work out, and another try could. */
export const canStartAgain = ({ stage, problem }: ApplicationState) =>
	!problem?.picture &&
	(stage === "failed" || (stage === "problem" && problem?.canRetry === true));

const FAST_MS = 3_000;
const SLOW_MS = 10_000;
/** How long to keep asking quickly before settling into a slower pace. */
const FAST_CHECKS = 40;
/** How often to look for an application that has just been started. */
const START_CHECKS = 5;
const START_CHECK_MS = 2_000;
const DRAFTS = "drafts";

/** An answer they cleared is undefined, which JSON would leave out: the first answer
 * would then come back. So it is kept as null. */
function keepDrafts(drafts: Record<string, FormDraft>) {
	keep(
		DRAFTS,
		mapAnswers(drafts, (answer) => answer ?? null),
	);
}
const readDrafts = (): Record<string, FormDraft> =>
	mapAnswers(
		readKept<Record<string, Record<string, FormAnswer | null>>>(DRAFTS) ?? {},
		(answer) => answer ?? undefined,
	);
function mapAnswers<From, To>(
	drafts: Record<string, Record<string, From>>,
	change: (answer: From) => To,
): Record<string, Record<string, To>> {
	return Object.fromEntries(
		Object.entries(drafts).map(([id, draft]) => [
			id,
			Object.fromEntries(
				Object.entries(draft).map(([label, answer]) => [label, change(answer)]),
			),
		]),
	);
}

/** The person's applications, and the buttons that move them along. */
export function useApplications() {
	const { token } = useSession();
	const posthog = usePostHog();
	const { updateBalance } = useDashboard();
	const loadList = useAction(api.applications.list);
	const loadBalance = useAction(api.applications.balance);
	const loadDetails = useAction(api.applications.missingDetails);
	const saveAnswers = useAction(api.applications.saveDetails);
	const startOne = useAction(api.applications.start);
	const savePass = useMutation(api.passes.set);

	const [rows, setRows] = useState<Application[] | null>(null);
	const [refused, setRefused] = useState<Refused>([]);
	const [listError, setListError] = useState<string | null>(null);
	/** Goes up each time the list loads: Tsenta is there. */
	const [answers, setAnswers] = useState(0);
	const [starting, setStarting] = useState<string[]>([]);
	const [problems, setProblems] = useState<Record<string, Problem>>({});
	// Jobs held back until the questions are answered, and how many sets there were.
	const [held, setHeldState] = useState<string[]>([]);
	// Saving answers takes a moment, and another job can join in the meantime.
	const heldNow = useRef<string[]>([]);
	function setHeld(next: string[]) {
		heldNow.current = next;
		setHeldState(next);
	}
	/** How many times answers were saved, to notice a list of questions gone old. */
	const saves = useRef(0);
	const [details, setDetails] = useState<(Details & { total: number }) | null>(
		null,
	);
	/** Jobs they pressed Apply on, then said "Not now" to the questions. */
	const [setAside, setSetAside] = useState<string[]>([]);
	const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
	const [showTimeline, setShowTimeline] = useState(false);
	const [passed, setPassed] = useState<string[]>([]);
	// The components page has no token, and keeps nothing.
	const [drafts, setDrafts] = useState<Record<string, FormDraft>>(() =>
		token ? readDrafts() : {},
	);
	useEffect(() => {
		if (token) keepDrafts(drafts);
	}, [drafts, token]);

	// Apply to all waits a moment. Leaving the page doesn't take it back.
	const startNow = useRef<(() => void) | null>(null);
	useEffect(() => () => startNow.current?.(), []);

	const latest = useRef(0);
	const checks = useRef(0);
	const newest = useRef<Promise<Application[] | null> | null>(null);
	/** The newest list, or null when it didn't load. */
	const refresh = useCallback(() => {
		const request = ++latest.current;
		async function run() {
			try {
				const next = await loadList({ sessionToken: token });
				// One asked for since then knows better.
				if (request !== latest.current) return newest.current;
				setRows(next.applications);
				setRefused(next.refused);
				setListError(null);
				setAnswers((count) => count + 1);
				// What was sent, skipped or failed has no unsent answers.
				setDrafts((all) => {
					const over = next.applications.filter(
						({ id, stage }) =>
							id in all && ["sent", "failed", "skipped"].includes(stage),
					);
					if (!over.length) return all;
					return Object.fromEntries(
						Object.entries(all).filter(
							([id]) => !over.some((row) => row.id === id),
						),
					);
				});
				return next.applications;
			} catch (error) {
				if (request !== latest.current) return newest.current;
				// Keeps the last good list. A new array lets the next check be planned.
				setRows((old) => old && [...old]);
				setListError(errorMessage(error));
				return null;
			}
		}
		newest.current = run();
		return newest.current;
	}, [loadList, token]);

	useEffect(() => {
		void refresh();
		return () => {
			latest.current++;
			newest.current = null;
		};
	}, [refresh]);

	// Until the first list is there no job has a button, so it keeps trying.
	useEffect(() => {
		if (rows || !listError) return;
		const timer = window.setInterval(() => void refresh(), SLOW_MS);
		return () => window.clearInterval(timer);
	}, [rows, listError, refresh]);

	// Tsenta can't tell the app when something moves, so it asks while any does.
	useEffect(() => {
		if (!rows?.some((row) => MOVING.includes(row.stage))) {
			checks.current = 0;
			return;
		}
		const check = () => {
			// A hidden tab waits until it is looked at again.
			if (document.hidden) {
				document.addEventListener("visibilitychange", check, { once: true });
				return;
			}
			checks.current++;
			void refresh();
		};
		const timer = window.setTimeout(
			check,
			checks.current < FAST_CHECKS ? FAST_MS : SLOW_MS,
		);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener("visibilitychange", check);
		};
	}, [rows, refresh]);

	// The balance moves when an application starts or is given back.
	// Which ones, not how many: a full list stays the same length.
	const spent = rows
		?.filter((row) => row.stage !== "failed" && row.stage !== "skipped")
		.map((row) => row.id)
		.join();
	const lastSpent = useRef<string | undefined>(undefined);
	const refreshBalance = useCallback(() => {
		loadBalance({ sessionToken: token })
			.then((balance) => {
				if (balance !== null) updateBalance(balance);
			})
			// The next change asks again.
			.catch(() => {});
	}, [loadBalance, token, updateBalance]);
	useEffect(() => {
		const before = lastSpent.current;
		lastSpent.current = spent;
		if (before === undefined || before === spent) return;
		refreshBalance();
	}, [spent, refreshBalance]);

	function stateOf(jobId: string): ApplicationState {
		const application = rows?.find((row) => row.jobId === jobId);
		// One tried again still has its last application.
		if (starting.includes(jobId)) return { stage: "starting", application };
		if (held.includes(jobId)) return { stage: "details" };
		// An application that is there after all matters more than an old problem.
		const live =
			application && !["failed", "skipped"].includes(application.stage);
		if (problems[jobId] && !live) {
			return { stage: "problem", problem: problems[jobId] };
		}
		if (live) return stateOfRow(application);
		// Refused before there was an application, so only the app remembers.
		const reason = refused.find((item) => item.jobId === jobId)?.reason;
		if (reason) {
			return {
				stage: "problem",
				problem: { message: "", canRetry: false, picture: reason },
			};
		}
		return application ? stateOfRow(application) : NONE;
	}

	async function startAll(ids: string[]) {
		// One at a time, so the balance can't be overrun and each has its own yes.
		let unseen: string[] = [];
		for (const jobId of ids) {
			try {
				await startOne({ sessionToken: token, jobId });
				// The components page has no token.
				if (token) {
					posthog.capture("application_started", { job_id: jobId });
					posthog.logger.info("application start accepted", { job_id: jobId });
				}
				unseen.push(jobId);
			} catch (error) {
				// A second press while the first is being done is not a problem.
				if (errorCode(error) === "busy") unseen.push(jobId);
				else {
					if (token) {
						posthog.capture("application_start_failed", {
							job_id: jobId,
							error_code: errorCode(error) ?? "unknown",
						});
						posthog.logger.warn("application start failed", {
							job_id: jobId,
							error_code: errorCode(error) ?? "unknown",
						});
					}
					setProblems((all) => ({ ...all, [jobId]: problemOf(error) }));
				}
			}
		}
		// It isn't over until the application shows up, or the person is told that
		// it didn't. Without that, a lost answer here would leave them with nothing.
		for (let check = 0; check < START_CHECKS; check++) {
			if (check > 0) {
				await new Promise((done) => window.setTimeout(done, START_CHECK_MS));
			}
			const list = await refresh();
			unseen = unseen.filter(
				(id) =>
					!list?.some(
						(row) =>
							row.jobId === id && !["failed", "skipped"].includes(row.stage),
					),
			);
			if (!unseen.length) break;
		}
		if (unseen.length) {
			// Trying again is safe: the server starts a job only once.
			const problem = {
				message: "Something went wrong",
				canRetry: true,
			};
			setProblems((all) => ({
				...all,
				...Object.fromEntries(unseen.map((id) => [id, problem])),
			}));
		}
		setStarting((all) => all.filter((id) => !ids.includes(id)));
		// The first list may have come after a coin was already used.
		refreshBalance();
	}

	/** Start these jobs, or first ask for what is missing. */
	async function begin(ids: string[]) {
		const jobs = ids.filter((id) => {
			const { stage } = stateOf(id);
			return canApply(stage) || stage === "failed" || stage === "problem";
		});
		if (!jobs.length) return;
		const hadNoResume = jobs.some((id) => problems[id]?.needsResume);
		setSetAside((all) => all.filter((id) => !jobs.includes(id)));
		setProblems((all) =>
			Object.fromEntries(
				Object.entries(all).filter(([id]) => !jobs.includes(id)),
			),
		);
		setStarting((all) => [...all, ...jobs]);
		try {
			let missing: Details;
			let asOf: number;
			do {
				asOf = saves.current;
				missing = await loadDetails({ sessionToken: token });
			} while (asOf !== saves.current);
			if (missing.groups.length || missing.unknown.length) {
				const { groups } = missing;
				setDetails((old) => ({
					...missing,
					total: Math.max(old?.total ?? 0, groups.length),
				}));
				setHeld([...new Set([...heldNow.current, ...jobs])]);
				setStarting((all) => all.filter((id) => !jobs.includes(id)));
				return;
			}
		} catch (error) {
			const problem = problemOf(error);
			if (token) {
				for (const jobId of jobs) {
					posthog.capture("application_start_failed", {
						job_id: jobId,
						error_code: errorCode(error) ?? "unknown",
					});
				}
			}
			if (problem.needsResume && hadNoResume) problem.needsResume = "still";
			setProblems((all) => ({
				...all,
				...Object.fromEntries(jobs.map((id) => [id, problem])),
			}));
			setStarting((all) => all.filter((id) => !jobs.includes(id)));
			return;
		}
		await startAll(jobs);
	}

	/** Save one set of answers, then ask the next or start. Throws if it fails. */
	async function answerDetails(
		group: Details["groups"][number],
		answers: string,
	) {
		await saveAnswers({
			sessionToken: token,
			group: group.id,
			labels: group.fields.map((field) => field.label),
			answers,
		});
		saves.current++;
		await checkDetails();
	}

	/** Look at what is still missing, and start once nothing is. Throws if it fails. */
	async function checkDetails() {
		const missing = await loadDetails({ sessionToken: token });
		if (missing.groups.length || missing.unknown.length) {
			setDetails((old) => ({
				...missing,
				total: Math.max(old?.total ?? 0, missing.groups.length),
			}));
			return;
		}
		const jobs = heldNow.current;
		setStarting((all) => [...all, ...jobs]);
		dropDetails();
		if (jobs.length) await startAll(jobs);
	}

	function dropDetails() {
		setHeld([]);
		setDetails(null);
	}

	/** "Not now": nothing went wrong, so the jobs can just be applied to again. */
	function putAside() {
		setSetAside((all) => [...new Set([...all, ...heldNow.current])]);
		dropDetails();
	}

	function select(id: string | null) {
		setSelectedMatchId(id);
		setShowTimeline(false);
	}
	/** Show a job's application in the side panel. */
	function open(id: string) {
		setSelectedMatchId(id);
		setShowTimeline(true);
	}

	return {
		rows,
		listError,
		answers,
		refresh,
		stateOf,
		begin,
		details,
		answerDetails,
		checkDetails,
		putAside,
		setAside,
		selectedMatchId,
		showTimeline,
		select,
		open,
		/** The button on a job: apply, or go to where it got to. */
		apply(id: string) {
			const state = stateOf(id);
			if (canApply(state.stage) || canStartAgain(state)) void begin([id]);
			open(id);
		},
		applyAll(ids: string[]) {
			const [first] = ids;
			if (!first) return;
			setStarting((all) => [...all, ...ids]);
			open(first);
			const stopWaiting = () => {
				startNow.current = null;
				setStarting((all) => all.filter((id) => !ids.includes(id)));
			};
			startNow.current = startUnlessUndone(
				`Applying to ${ids.length} jobs for ${ids.length} coins`,
				() => {
					stopWaiting();
					// It still sees them as free to apply to, as when they pressed.
					void begin(ids);
				},
				() => {
					stopWaiting();
					setSelectedMatchId((id) => (id === first ? null : id));
				},
			);
		},
		/** Answers to an employer's form that aren't sent yet, by application. */
		drafts,
		setDraft(applicationId: string, draft: FormDraft) {
			setDrafts((all) => ({ ...all, [applicationId]: draft }));
		},
		passed,
		/** Never suggests it again, unless they take it back. */
		pass({ id, title }: JobMatch, onUndo?: () => void) {
			const takeBack = () => {
				setPassed((all) => all.filter((other) => other !== id));
				onUndo?.();
			};
			setPassed((all) => [...all, id]);
			if (token) posthog.capture("job_passed", { job_id: id });
			if (selectedMatchId === id) select(null);
			// Unsaved, it would come back after a reload, so it comes back now.
			savePass({ sessionToken: token, jobId: id, passed: true }).catch(
				takeBack,
			);
			const undo = () => {
				takeBack();
				savePass({ sessionToken: token, jobId: id, passed: false }).catch(
					() => {
						// It is still passed on, so it shouldn't look as if it came back.
						setPassed((all) => [...all, id]);
						showUndoToast(`Couldn’t bring back ${title}`, undo, "Try again");
					},
				);
			};
			showUndoToast(`Passed on ${title}`, undo);
		},
	};
}

export type Applications = ReturnType<typeof useApplications> & {
	/** Asks Mochi for jobs like this one, in the chat they are in. */
	findSimilar?: (job: JobMatch) => void;
	/** Shows why they can't apply to it, where the chat says so. */
	view?: (id: string) => void;
};

/** An applied-to job that is no longer among the matches: only its names are known. */
export function jobFromApplication(
	application: Application | undefined,
): JobMatch | null {
	if (!application?.jobId) return null;
	return {
		id: application.jobId,
		title: application.title ?? "Untitled role",
		companyName: application.companyName ?? "Unknown company",
		matchScore: null,
		location: null,
		companyType: null,
		companySize: null,
		employmentType: null,
		level: null,
		workplaceType: null,
		url: null,
	};
}
