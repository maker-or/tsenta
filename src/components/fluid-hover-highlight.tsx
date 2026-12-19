// Re-export shim: the registry installs this file under components/, but
// Fluid components import it from "@/components/ui/fluid-hover-highlight".
// The single implementation lives in ui/ so both paths resolve.
export * from "@/components/ui/fluid-hover-highlight";
