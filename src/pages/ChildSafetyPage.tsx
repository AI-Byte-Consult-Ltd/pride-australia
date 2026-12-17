import { ShieldCheck } from "lucide-react";
import PageSEO from "@/components/PageSEO";
import Layout from "@/components/layout/Layout";

/** Public child safety standards (CSAE) page, required by Google Play for social apps. */
const ChildSafetyPage = () => (
  <>
    <PageSEO
      title="Child safety standards — Pride Social Network"
      description="Pride Social Network's published standards against child sexual abuse and exploitation (CSAE): zero tolerance, 18+ only, in-app reporting and cooperation with authorities."
      path="/child-safety"
    />
    <Layout>
      <section className="py-16 lg:py-24">
        <div className="container max-w-2xl">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Child safety standards</h1>
          <p className="mt-4 text-muted-foreground">
            Pride Social Network is operated by AI Byte Consult Ltd. These are our published standards against child
            sexual abuse and exploitation (CSAE). They apply to the website, the Android app and the Windows app.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">Zero tolerance</h2>
          <p className="mt-4 text-muted-foreground">
            We prohibit any content or behaviour that sexually exploits or endangers children. This includes child
            sexual abuse material (CSAM), sexualised images or descriptions of minors, grooming, sextortion, trafficking,
            and any attempt to contact a minor for sexual purposes. Accounts that break this rule are removed
            permanently, and the content is preserved and reported as described below.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">Adults only</h2>
          <p className="mt-4 text-muted-foreground">
            The network is for people aged 18 and over. Sign-up asks for a date of birth and refuses anyone under 18.
            Accounts we find to belong to a minor are closed.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">How to report</h2>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-muted-foreground">
            <li>
              In the app or on the website, open the <strong>⋯</strong> menu on any post or profile and choose{" "}
              <strong>Report</strong>. Describe the problem, for example "child safety". Reports are confidential.
            </li>
            <li>
              You can also email{" "}
              <a className="text-primary underline" href="mailto:info@aibyteconsult.com?subject=Child%20safety%20report">
                info@aibyteconsult.com
              </a>{" "}
              with the subject "Child safety report" and a link to the post or profile.
            </li>
            <li>You can block any user at once from the same menu.</li>
          </ul>

          <h2 className="mt-10 font-display text-xl font-semibold">What we do with a report</h2>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-muted-foreground">
            <li>Child safety reports are reviewed first, as a priority.</li>
            <li>Offending content is removed and the account is banned.</li>
            <li>
              Apparent CSAM is reported to the relevant authorities, including the National Center for Missing &amp;
              Exploited Children (NCMEC) and the competent national law enforcement and hotlines in the user's country
              (for example through the INHOPE network in the EU), as the law requires.
            </li>
            <li>We cooperate with law enforcement requests that relate to child safety.</li>
          </ul>

          <h2 className="mt-10 font-display text-xl font-semibold">Compliance</h2>
          <p className="mt-4 text-muted-foreground">
            We comply with the child safety laws that apply to us, including EU and UK law, and with the Google Play
            child safety standards policy.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">Child safety contact</h2>
          <p className="mt-4 text-muted-foreground">
            Our designated contact for child safety and CSAM prevention is reachable at{" "}
            <a className="text-primary underline" href="mailto:info@aibyteconsult.com">
              info@aibyteconsult.com
            </a>
            . If a child is in immediate danger, contact your local emergency services first.
          </p>
        </div>
      </section>
    </Layout>
  </>
);

export default ChildSafetyPage;
