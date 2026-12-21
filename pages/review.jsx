// Tascosa Audio — pages/review.jsx  (lives at tascosaaudio.com/review)
//
// Sends anyone who opens tascosaaudio.com/review straight to the Google review form.
// It is a temporary (302) redirect on the server, so there is no page flash and you
// can change the destination later without browsers remembering the old one.
//
// TO CHANGE THE DESTINATION: edit REVIEW_URL below.

const REVIEW_URL = "https://g.page/r/CUYW782-oq-MEBM/review";

export async function getServerSideProps() {
  return {
    redirect: {
      destination: REVIEW_URL,
      permanent: false,
    },
  };
}

// Never shown in normal use because of the redirect above. Next.js still needs a component.
export default function Review() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0a0a0a", color: "#fff", fontFamily: "sans-serif", textAlign: "center", padding: "24px" }}>
      <p>
        Taking you to Google&hellip; <a href={REVIEW_URL} style={{ color: "#dc5f14" }}>Tap here if nothing happens.</a>
      </p>
    </main>
  );
}
