import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import PageSEO from "@/components/PageSEO";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";

/** Public page on how to delete a PRIDE account (linked from the Google Play listing). */
const DeleteAccountPage = () => (
  <>
    <PageSEO
      title="Delete your account — Pride Social Network"
      description="How to permanently delete your Pride Social Network account and data, on the website or in the Android and Windows apps."
      path="/delete-account"
    />
    <Layout>
      <section className="py-16 lg:py-24">
        <div className="container max-w-2xl">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Trash2 className="h-6 w-6" />
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Delete your account</h1>
          <p className="mt-4 text-muted-foreground">
            Pride Social Network (by AI Byte Consult Ltd.) lets you delete your account and all its data yourself, at
            any time, on the website and in the Android and Windows apps.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">Steps</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-6">
            <li>Sign in to your account.</li>
            <li>
              Open <strong>Dashboard → Settings</strong>.
            </li>
            <li>
              Scroll to <strong>Delete account</strong>, tap <strong>Delete my account</strong> and confirm.
            </li>
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="pride" asChild>
              <Link to="/dashboard/settings">Go to Settings</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/login">Sign in</Link>
            </Button>
          </div>

          <h2 className="mt-10 font-display text-xl font-semibold">What is deleted</h2>
          <p className="mt-4 text-muted-foreground">
            Your profile, posts, replies, likes, follows, uploaded images, referral records and Pride Coins are deleted
            immediately and permanently. Deletion cannot be undone.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">What may be kept</h2>
          <p className="mt-4 text-muted-foreground">
            Records we must keep by law, such as payment records for past support packages, are kept only for the
            period the law requires and are not linked to a public profile.
          </p>

          <h2 className="mt-10 font-display text-xl font-semibold">Can't sign in?</h2>
          <p className="mt-4 text-muted-foreground">
            Email{" "}
            <a className="text-primary underline" href="mailto:info@aibyteconsult.com?subject=Delete%20my%20PRIDE%20account">
              info@aibyteconsult.com
            </a>{" "}
            from the address you registered with, and we will delete the account within 30 days.
          </p>
        </div>
      </section>
    </Layout>
  </>
);

export default DeleteAccountPage;
