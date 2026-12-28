// What each Mochi is told. Apart from the tools, since tracing reads this too: eve refuses
// to build tracing that imports a tool which waits, such as show_form.
import { MOCHI_AGENTS, type MochiAgent } from "../../src/lib/mochi-agents";
import connections from "./connections.md?raw";
import general from "./general.md?raw";
import interviews from "./interviews.md?raw";

export const INSTRUCTIONS: Record<MochiAgent, string> = {
	general,
	interviews,
	connections,
};

/** Which Mochi a model call was for, by the instructions it was given. */
export const mochiTold = (instructions: string) =>
	MOCHI_AGENTS.find((name) => instructions.includes(INSTRUCTIONS[name].trim()));
