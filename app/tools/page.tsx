export default function Tools() {
  return (
    <>
      <h1>Conference tools</h1>
      <p className="sub">Tools the events team uses at shows, starting with the conference box inventory tracker.</p>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Conference box inventory tracker</h2>
        <p>
          The Box Check app packs and checks each conference box by scanning its parts: packing (outgoing) and return check (incoming), with a flag for boxes that
          travel on a customs carnet.
        </p>
        <p className="note">Screenshot of the Box Check app, for presentation. This is an image, not a working tool.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/box-check.png" alt="Box Check app screenshot: packing view for box K630-002" style={{ display: "block", maxWidth: 420, width: "100%", border: "1px solid var(--line)", borderRadius: 10 }} />
      </div>
    </>
  );
}
