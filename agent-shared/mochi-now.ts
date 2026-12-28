// Which Mochi answers in this chat right now. switch_mochi changes it, and eve keeps it
// with the chat. Null until the first switch: then it is the one the chat was opened with.
import { defineState } from "eve/context";
import type { MochiAgent } from "../src/lib/mochi-agents";

export const mochiNow = defineState<MochiAgent | null>(
	"tsenta.mochi-now",
	() => null,
);
