/** Temporary placeholder for admin pages that land in later commits of this phase. */
export function Pending({ title }: { title: string }) {
  return (
    <div className="a-page-head">
      <div>
        <h1>{title}</h1>
        <p className="a-muted">This page is being built in the next step.</p>
      </div>
    </div>
  );
}
