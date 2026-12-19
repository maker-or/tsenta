// Re-export shim: thinking-steps imports "@/components/badge" while the
// registry installs Badge under ui/. Single implementation: ui/.
export * from "@/components/ui/badge";
