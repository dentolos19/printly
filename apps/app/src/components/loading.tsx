import { Spinner } from "#/components/ui/spinner";

export default function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <Spinner className="size-8 motion-reduce:animate-none" />
    </main>
  );
}
