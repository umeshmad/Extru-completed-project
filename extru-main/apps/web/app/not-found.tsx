// Prevent static generation for this error page
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <h1 className="text-muted-foreground">
        Misplaced by a&nbsp;
        <span className="text-secondary-foreground">human</span>
        &nbsp;on earth!
      </h1>
    </main>
  );
}
