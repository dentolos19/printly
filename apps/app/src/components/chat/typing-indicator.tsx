export type TypingIndicatorProps = { users: { userId: string; userName: string }[] };

/** Says who is typing. It keeps its height while nobody is, so the messages above it stay still. */
export function TypingIndicator({ users }: TypingIndicatorProps) {
  const [first, second] = users;
  const text =
    users.length > 2
      ? `${first.userName} and ${users.length - 1} others are typing…`
      : second
        ? `${first.userName} and ${second.userName} are typing…`
        : first && `${first.userName} is typing…`;

  return (
    <p aria-live="polite" className="h-5 truncate text-xs text-muted-foreground">
      {text}
    </p>
  );
}
