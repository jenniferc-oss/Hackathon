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
        <p className="note">The prototype shows a screenshot of Box Check here. It isn’t included in this app yet because this repository is public and the screenshot shows device serial numbers.</p>
      </div>
    </>
  );
}
