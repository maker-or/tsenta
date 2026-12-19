// Re-export shim: chat-message imports "@/components/file-thumbnail" while
// the registry installs the component under ui/. Single implementation: ui/.
export * from "@/components/ui/file-thumbnail";
