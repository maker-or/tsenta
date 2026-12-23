import { useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useRef, useState } from "react";
import { type JobMatch, useDashboard } from "@/components/dashboard-data";
import { errorCode, errorMessage, useSession } from "@/components/session";
import type { FormAnswer } from "@/lib/inline-form";
import { api } from "../../convex/_generated/api";

export type Application = FunctionReturnType<
	typeof api.applications.list
>[number];
export type FormDraft = Record<string, FormAnswer | undefined>;
type Details = FunctionReturnType<typeof api.applications.missingDetails>;

type Problem = {
	/** When "This didn't start" would say too much. */
	title?: string;
	message: string;
	/** Trying again could work. It can't for a closed posting, say. */
	canRetry: boolean;
};

const problemOf = (error: unknown): Problem => ({
	message: errorMessage(error),
	canRetry: errorCode(error) !== "refused",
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

const FAST_MS = 3_000;
const SLOW_MS = 10_000;
/** How long to keep asking quickly before settling into a slower pace. */
const FAST_CHECKS = 40;
/** How often to look for an application that has just been started. */
const START_CHECKS = 5;
const START_CHECK_MS = 2_000;

/** The person's applications, and the buttons that move them along. */
export function useApplications() {
	const { token } = useSession();
	const { updateBalance } = useDashboard();
	const loadList = useAction(api.applications.list);
	const loadBalance = useAction(api.applications.balance);
	const loadDetails = useAction(api.applications.missingDetails);
	const saveAnswers = useAction(api.applications.saveDetails);
	const startOne = useAction(api.applications.start);

	const [rows, setRows] = useState<Application[] | null>(null);
	const [listError, setListError] = useState<string | null>(null);
	const [starting, setStarting] = useState<string[]>([]);
	const [problems, setProblems] = useState<Record<string, Problem>>({});
	// Jobs held back until the questions are answered, and how many sets there were.
	const [held, setHeld] = useState<string[]>([]);
	const [details, setDetails] = useState<(Details & { total: number }) | null>(
		null,
	);
	const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
	const [showTimeline, setShowTimeline] = useState(false);
	const [passed, setPassed] = useState<string[]>([]);
	const [drafts, setDrafts] = useState<Record<string, FormDraft>>({});

	const latest = useRef(0);
	const checks = useRef(0);
	/** The newest list, or null when this didn't get it. */
	const refresh = useCallback(async () => {
		const request = ++latest.current;
		try {
			const next = await loadList({ sessionToken: token });
			if (request !== latest.current) return null;
			setRows(next);
			setListError(null);
			return next;
		} catch (error) {
			if (request !== latest.current) return null;
			// Keeps the last good list. A new array lets the next check be planned.
			setRows((old) => old && [...old]);
			setListError(errorMessage(error));
			return null;
		}
	}, [loadList, token]);

	useEffect(() => {
		void refresh();
		return () => {
			latest.current++;
		};
	}, [refresh]);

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
	const spent = rows?.filter(
		(row) => row.stage !== "failed" && row.stage !== "skipped",
	).length;
	const lastSpent = useRef<number | undefined>(undefined);
	useEffect(() => {
		const before = lastSpent.current;
		lastSpent.current = spent;
		if (before === undefined || before === spent) return;
		loadBalance({ sessionToken: token })
			.then((balance) => {
				if (balance !== null) updateBalance(balance);
			})
			// The next change asks again.
			.catch(() => {});
	}, [spent, loadBalance, token, updateBalance]);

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
		return application ? { stage: application.stage, application } : NONE;
	}

	async function startAll(ids: string[]) {
		// One at a time, so the balance can't be overrun and each has its own yes.
		let unseen: string[] = [];
		for (const jobId of ids) {
			try {
				await startOne({ sessionToken: token, jobId });
				unseen.push(jobId);
			} catch (error) {
				// A second press while the first is being done is not a problem.
				if (errorCode(error) === "busy") unseen.push(jobId);
				else setProblems((all) => ({ ...all, [jobId]: problemOf(error) }));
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
				title: "We couldn’t check this one",
				message: "It may have started. Nothing was sent to the employer.",
				canRetry: true,
			};
			setProblems((all) => ({
				...all,
				...Object.fromEntries(unseen.map((id) => [id, problem])),
			}));
		}
		setStarting((all) => all.filter((id) => !ids.includes(id)));
	}

	/** Start these jobs, or first ask for what is missing. */
	async function begin(ids: string[]) {
		const jobs = ids.filter((id) => {
			const { stage } = stateOf(id);
			return canApply(stage) || stage === "failed" || stage === "problem";
		});
		if (!jobs.length) return;
		setProblems((all) =>
			Object.fromEntries(
				Object.entries(all).filter(([id]) => !jobs.includes(id)),
			),
		);
		setStarting((all) => [...all, ...jobs]);
		try {
			const missing = await loadDetails({ sessionToken: token });
			if (missing.groups.length || missing.unknown.length) {
				setDetails({ ...missing, total: missing.groups.length });
				setHeld((all) => [...new Set([...all, ...jobs])]);
				setStarting((all) => all.filter((id) => !jobs.includes(id)));
				return;
			}
		} catch (error) {
			const problem = problemOf(error);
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
		const missing = await loadDetails({ sessionToken: token });
		if (missing.groups.length || missing.unknown.length) {
			setDetails((old) => ({
				...missing,
				total: Math.max(old?.total ?? 0, missing.groups.length),
			}));
			return;
		}
		const jobs = held;
		setStarting((all) => [...all, ...jobs]);
		dropDetails();
		await startAll(jobs);
	}

	function dropDetails() {
		setHeld([]);
		setDetails(null);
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
		refresh,
		stateOf,
		begin,
		details,
		answerDetails,
		dropDetails,
		selectedMatchId,
		showTimeline,
		select,
		open,
		/** The button on a job: apply, or go to where it got to. */
		apply(id: string) {
			if (canApply(stateOf(id).stage)) void begin([id]);
			open(id);
		},
		applyAll(ids: string[]) {
			void begin(ids);
			if (ids[0]) open(ids[0]);
		},
		/** Answers to an employer's form that aren't sent yet, by application. */
		drafts,
		setDraft(applicationId: string, draft: FormDraft) {
			setDrafts((all) => ({ ...all, [applicationId]: draft }));
		},
		passed,
		pass(id: string) {
			setPassed((all) => [...all, id]);
			if (selectedMatchId === id) select(null);
		},
	};
}

export type Applications = ReturnType<typeof useApplications>;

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
