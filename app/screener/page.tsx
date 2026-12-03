import { Screener } from "./screener";

export default function ScreenerPage() {
  return (
    <>
      <h1>Booth screener</h1>
      <p className="note warn">
        <strong>Booth triage aid, not a clinical tool.</strong> It only helps staff decide whether to offer a demo slot now, flag it for the on-site
        Trexo-trained clinician, or decline politely. It does not assess suitability for the device, and nothing entered here is saved or sent.
        Eligibility submissions belong in the HIPAA-enabled form and the CRM.
      </p>
      <Screener />
    </>
  );
}
